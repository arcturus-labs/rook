import { webId } from '../src/core.js';
import { strict as assert } from 'node:assert';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const home = process.env.ROOK_HOME;
const port = Number(process.env.ROOK_PORT);
if (!home || !port || port === 7665) throw new Error('Use isolated ROOK_HOME and nonproduction ROOK_PORT');
const fixture = (await readFile(join(home, 'fixture.log'), 'utf8')).trim().split('\n').at(-1)!;
const evidence = join(home, 'evidence');
await mkdir(evidence, { recursive: true });
const browser = await chromium.launchPersistentContext(join(home, 'chrome-profile'), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${fileURLToPath(new URL('../', import.meta.url))}`, `--load-extension=${fileURLToPath(new URL('../', import.meta.url))}`] });
try {
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  const diagnostics: string[] = [];
  worker.on('console', message => { if (message.type() === 'info') diagnostics.push(message.text()); });
  await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port, attentionThreshold: 30 }), port);
  const page = await browser.newPage();
  const first = fixture + '/project/no-file/doc';
  const second = fixture + '/project/no-file/other';
  const list = async () => (await (await fetch(`http://127.0.0.1:${port}/rook/environments`)).json()) as Record<string, unknown>;
  await page.goto(first);
  await eventually(async () => webId(first) in await list());
  let active = await list();
  assert.ok([webId(first), webId(fixture), webId(fixture) + '/project/no-file'].every(id => id in active));
  assert.ok(!(webId(fixture) + '/project' in active));
  const sibling = await browser.newPage();
  await sibling.goto(second);
  await eventually(async () => webId(second) in await list());
  await page.close();
  await eventually(async () => !(webId(first) in await list()));
  assert.ok(webId(fixture) in await list());
  const client = await browser.newPage();
  await client.goto(`http://127.0.0.1:${port}/rook/client/`);
  await client.screenshot({ path: join(evidence, 'client-list.png'), fullPage: true });
  const detailUrl = `http://127.0.0.1:${port}/rook/client/environments/${encodeURIComponent(webId(fixture))}`;
  await client.goto(detailUrl);
  await client.screenshot({ path: join(evidence, 'client-detail.png'), fullPage: true });
  await client.goto(detailUrl + '/metadata');
  await client.screenshot({ path: join(evidence, 'client-metadata.png'), fullPage: true });
  await client.goto(detailUrl + '/llms.txt');
  await client.screenshot({ path: join(evidence, 'client-llms.png'), fullPage: true });
  await sibling.bringToFront();
  // Public-site availability varies by network: an actual visit and capability assertion are required.
  const publicPage = await browser.newPage();
  await publicPage.goto('https://stripe.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await eventually(async () => 'web:stripe.com' in await list());
  const publicDetail = await (await fetch(`http://127.0.0.1:${port}/rook/environments/detail?environment_id=${encodeURIComponent('web:stripe.com')}`)).json() as { capabilities: { type: string }[] };
  assert.ok(publicDetail.capabilities.some(capability => capability.type === 'llms_txt'));
  await client.reload();
  await client.screenshot({ path: join(evidence, 'client-public.png'), fullPage: true });
  await writeFile(join(evidence, 'diagnostics.jsonl'), diagnostics.join('\n') + '\n');
  assert.ok(diagnostics.some(line => line.includes('"operation":"activate"') && line.includes('"requestId"')));
  assert.ok(!diagnostics.some(line => /Nested fixture page|Root fixture capability|Project fixture capability/.test(line)));
  console.log(JSON.stringify({ fixture, activeIds: Object.keys(await list()), evidence, diagnosticEvents: diagnostics.length }));
} finally { await browser.close(); }
async function eventually(check: () => Promise<boolean>) {
  for (let i = 0; i < 120; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail('Product QA expected state absent after 12 seconds');
}
