import { webId } from '../src/core.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

// Opt-in live smoke against real publishers of well-known agent skill archives.
// It needs network and an isolated running service, is never part of `npm test`
// or `scripts/qa.sh`, and asserts nothing about third-party content: a public
// site that is offline, blocked or has changed is reported as an infrastructure
// result, not a failure. Usage (from observers/chrome, after scripts/run.sh):
//   ROOK_HOME=<isolated> ROOK_PORT=<nonproduction> npx tsx tests/smoke-evilmartians.ts [site-url ...]
const home = process.env.ROOK_HOME;
const port = Number(process.env.ROOK_PORT);
if (!home || !port || port === 7665) throw new Error('Use isolated ROOK_HOME and nonproduction ROOK_PORT');
const sites = process.argv.slice(2).length ? process.argv.slice(2) : ['https://evilmartians.com/'];
const evidence = join(home, 'evidence');
await mkdir(evidence, { recursive: true });
const extension = fileURLToPath(new URL('../', import.meta.url));
const browser = await chromium.launchPersistentContext(join(home, 'chrome-profile-smoke'), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
type Detail = { capabilities: { type: string; name: string; files?: Record<string, string> }[] };
const results: unknown[] = [];
try {
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  const outcomes: Record<string, number> = {};
  worker.on('console', message => { for (const match of message.text().matchAll(/"outcome":"([a-z_]+)"/g)) outcomes[match[1]!] = (outcomes[match[1]!] ?? 0) + 1; });
  await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
  for (const site of sites) {
    const id = webId(new URL(site).origin);
    const page = await browser.newPage();
    try {
      await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 30000 });
      let detail: Detail | undefined;
      for (let attempt = 0; attempt < 300 && !detail; attempt++) {
        const response = await fetch(`http://127.0.0.1:${port}/rook/environments/detail?environment_id=${encodeURIComponent(id)}`);
        if (response.ok) detail = await response.json() as Detail;
        else await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!detail) { results.push({ site, result: 'infrastructure: environment never activated (offline, blocked or no index)' }); continue; }
      // Wait for the probe to finish adding skills: activations are idempotent upserts, so poll until the skill count settles.
      let previous = -1;
      for (let attempt = 0; attempt < 100 && detail.capabilities.length !== previous; attempt++) {
        previous = detail.capabilities.length;
        await new Promise(resolve => setTimeout(resolve, 1500));
        detail = await (await fetch(`http://127.0.0.1:${port}/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json() as Detail;
      }
      const skills = detail.capabilities.filter(capability => capability.type === 'skill');
      const multi = skills.filter(skill => Object.keys(skill.files ?? {}).length > 1);
      results.push({ site, result: 'activated', skills: skills.length, multiFileSkills: multi.length, fileCounts: Object.fromEntries(skills.map(skill => [skill.name, Object.keys(skill.files ?? {}).length])), llmsTxt: detail.capabilities.some(capability => capability.type === 'llms_txt') });
      if (multi[0]) {
        const client = await browser.newPage();
        await client.goto(`http://127.0.0.1:${port}/rook/client/environments/${encodeURIComponent(id)}/skills/${multi[0].name}`);
        for (const path of Object.keys(multi[0].files!).slice(0, 4)) await client.getByText(path, { exact: true }).click();
        await client.screenshot({ path: join(evidence, `smoke-${new URL(site).hostname}.png`), fullPage: true });
        await client.close();
      }
    } catch (error) { results.push({ site, result: `infrastructure: ${error instanceof Error ? error.name : 'error'}` }); }
    finally { await page.close(); }
  }
  results.push({ diagnosticOutcomes: outcomes });
  await writeFile(join(evidence, 'smoke.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally { await browser.close(); }
