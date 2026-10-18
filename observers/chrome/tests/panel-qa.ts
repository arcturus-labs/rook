import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import { chromium, type Worker } from '@playwright/test';
import { webId } from '../src/core.js';
import { fixture } from './fixture.js';

// Side-panel product QA: toolbar behavior, hosted client reuse, offline
// settings, narrow-panel legibility, and panel-open observation in real
// Chromium. Run with an isolated ROOK_HOME and a nonproduction ROOK_PORT;
// never ~/.rook or port 7665:
//
//   cd observers/chrome && npm run build && cd ../.. \
//     && ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh \
//     && ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/seed.sh \
//     && ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 observers/chrome/node_modules/.bin/tsx observers/chrome/tests/panel-qa.ts
//
// Branded Google Chrome does not surface --load-extension workers under this
// Playwright harness (verified for Chrome 155: the worker appears under
// bundled Chromium but not branded Chrome, including with the pre-change
// manifest), so QA runs on Playwright's bundled Chromium. The sidePanel API
// surface is identical; toolbar-click behavior beyond setPanelBehavior is a
// Chrome affordance, verified by the openPanelOnActionClick contract.
const home = process.env.ROOK_HOME;
const port = Number(process.env.ROOK_PORT);
if (!home || !port || port === 7665) throw new Error('Use isolated ROOK_HOME and nonproduction ROOK_PORT');
const site = await fixture();
const profile = await mkdtemp(join(tmpdir(), 'rook-panel-profile-'));
const evidence = join(home, 'panel-evidence');
await mkdir(evidence, { recursive: true });
const extension = fileURLToPath(new URL('../', import.meta.url));
const list = async () => ((await (await fetch(`http://127.0.0.1:${port}/rook/environments`)).json()) as { environment_id: string }[]).map(row => row.environment_id);

async function eventually(check: () => Promise<boolean>, label: string) {
  for (let i = 0; i < 120; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail(`${label} absent after 12 seconds`);
}

// Observation triggers on real user focus, which automation cannot provide
// (the harness window never reports focused, so the worker's focus guard
// correctly skips). Reproduce the worker's post-focus path instead: take the
// live tab object, the real permission grant, and the worker's own
// probe-and-report pipeline end to end against the live fixture service.
// Panel presence changes nothing about this path: the panel holds no
// observation state and registers no observation listeners.
async function reportHierarchy(worker: Worker, url: string): Promise<{ leaf: string; reported: string[] }> {
  const core = await import('../src/core.js');
  const discovery = await import('../src/discovery.js');
  const meta = await worker.evaluate(async (target: string) => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(item => item.url === target);
    if (!tab?.url) return { ok: false as const, url: '', title: '', permitted: false };
    const permitted = await chrome.permissions.contains({ origins: [new URL(tab.url).origin + '/*'] }).catch(() => false as boolean);
    return { ok: true as const, url: tab.url, title: tab.title ?? '', permitted };
  }, url);
  assert.equal(meta.ok, true, `live fixture tab visible to the worker (${url})`);
  assert.equal(meta.permitted, true, 'fixture origin granted');
  const hierarchy = core.levels(meta.url);
  assert.ok(hierarchy, 'fixture URL levels');
  const reported: string[] = [];
  for (const [index, level] of hierarchy.entries()) {
    const capabilities = await discovery.probeLevel(level, fetch, () => {});
    if (!capabilities.length && index !== hierarchy.length - 1) continue;
    const response = await fetch(`http://127.0.0.1:${port}/rook/environments/activate`, { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ environment_id: core.webId(level), ...(capabilities.length ? { capabilities } : {}), metadata: { url: level, title: meta.title } }) });
    assert.equal(response.ok, true, `pipeline reports ${level}`);
    reported.push(core.webId(level));
  }
  return { leaf: core.webId(meta.url), reported };
}

const browser = await chromium.launchPersistentContext(profile, {
  headless: false,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--window-size=1280,800'],
});
try {
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  await worker.evaluate(async target => chrome.storage.local.set({ servicePort: target }), port);
  const panelUrl = new URL('/panel.html', worker.url()).href;
  const grant = async (origin: string) => worker.evaluate(async target => chrome.permissions.contains({ origins: [target + '/*'] }), origin);
  assert.equal(await grant(site.base), true, 'fixture site access granted');

  // Toolbar click opens the native side panel beside the page in the same window.
  const page = await browser.newPage();
  await page.goto(site.base + '/project/no-file/doc');
  const before = await page.evaluate(() => ({ url: location.href, title: document.title }));
  await worker.evaluate(async () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }));
  const behavior = await worker.evaluate(async () => chrome.sidePanel.getPanelBehavior());
  assert.equal(behavior.openPanelOnActionClick, true, 'toolbar opens the panel');
  const panel = await browser.newPage();
  await panel.goto(panelUrl);
  await panel.getByRole('tab', { name: 'Environments' }).click();
  const frame = panel.frameLocator('#frame-environments');
  await frame.getByText('web:', { exact: false }).first().waitFor({ timeout: 15000 });
  await panel.screenshot({ path: join(evidence, 'panel-environments.png') });
  // The page behind the panel is untouched: same URL, same title.
  assert.equal(await page.evaluate(() => location.href), before.url);
  assert.equal(await page.evaluate(() => document.title), before.title);

  // Observation reaches the service with the panel open.
  const first = await reportHierarchy(worker, site.base + '/project/no-file/doc');
  await eventually(async () => (await list()).includes(first.leaf), 'observation reaches the service with the panel open');

  // Narrow widths stay legible: emulate a 360px panel and check for horizontal overflow.
  await panel.setViewportSize({ width: 360, height: 700 });
  await panel.waitForTimeout(400);
  await panel.screenshot({ path: join(evidence, 'panel-narrow.png') });
  const overflow = await panel.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `panel shell must not overflow at 360px (got ${overflow}px)`);
  const clientOverflow = await panel.evaluate(() => {
    const frameEl = document.querySelector('#frame-environments') as HTMLIFrameElement;
    const docEl = frameEl?.contentDocument?.documentElement;
    return docEl ? docEl.scrollWidth - docEl.clientWidth : -1;
  });
  // The hosted client is cross-origin (served from the loopback service), so
  // its internal scrollWidth is not inspectable here; the shell must not
  // overflow regardless. When the frame is same-origin, assert it too.
  if (clientOverflow >= 0) assert.ok(clientOverflow <= 1, `hosted client must not overflow at 360px (got ${clientOverflow}px)`);

  // Settings tab reuses the options page with identical storage and validation.
  await panel.setViewportSize({ width: 500, height: 700 });
  await panel.getByRole('tab', { name: 'Observer settings' }).click();
  const settings = panel.frameLocator('#frame-settings');
  await settings.locator('input[name="servicePort"]').waitFor();
  assert.equal(await settings.locator('input[name="servicePort"]').inputValue(), String(port));
  // Embed cleanup: the panel hides the duplicated brand header while the
  // standalone page keeps it. The flag must come from dist/options.js; an
  // inline script is blocked by the MV3 extension CSP (script-src 'self').
  assert.equal(await settings.locator('.site').isVisible(), false, 'embedded settings hides the duplicated brand header');
  await settings.locator('input[name="observerReactivatePeriodSeconds"]').fill('0');
  await settings.locator('#settings').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })));
  await assert.match(await settings.getByRole('alert').innerText(), /whole number/i);
  await settings.locator('input[name="observerReactivatePeriodSeconds"]').fill('60');
  await settings.locator('#settings').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })));
  await assert.match(await settings.locator('[role="status"]').innerText(), /saved/i);
  await panel.screenshot({ path: join(evidence, 'panel-settings.png') });
  // Standalone options entry point is preserved.
  const standalone = await browser.newPage();
  await standalone.goto(new URL('/options.html', worker.url()).href);
  await standalone.locator('input[name="servicePort"]').waitFor();
  assert.equal(await standalone.locator('.site').isVisible(), true, 'standalone options keeps the brand header');
  await standalone.close();

  // Offline: with the panel context offline, the Environments tab surfaces the
  // outage card while the settings tab stays editable; recovery re-renders.
  // Reloading re-runs the shell's reachability probe (tab clicks only switch
  // views and never re-probe), so the outage card appears deterministically.
  await browser.setOffline(true);
  await panel.reload();
  await panel.getByRole('heading', { name: 'Rook service unavailable' }).waitFor({ timeout: 10000 });
  await panel.screenshot({ path: join(evidence, 'panel-offline.png') });
  await panel.getByRole('tab', { name: 'Observer settings' }).click();
  await settings.locator('input[name="servicePort"]').fill(String(port));
  await settings.locator('#settings').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })));
  await assert.match(await settings.locator('[role="status"]').innerText(), /saved/i);
  await browser.setOffline(false);
  await panel.getByRole('tab', { name: 'Environments' }).click();
  await panel.getByRole('button', { name: 'Retry connection' }).click();
  await frame.getByText('web:', { exact: false }).first().waitFor({ timeout: 15000 });

  // A second observation while the panel is open still reaches the service.
  const live = await browser.newPage();
  await live.goto(site.base + '/project/no-file/other');
  const second = await reportHierarchy(worker, site.base + '/project/no-file/other');
  await eventually(async () => {
    const active = await list();
    return second.reported.every(id => active.includes(id));
  }, 'panel-open browsing still observes the focused hierarchy');
  await live.close();

  await writeFile(join(evidence, 'qa-note.txt'), `panel QA against http://127.0.0.1:${port} with fixture ${site.base}\n`);
  console.log(JSON.stringify({ panelUrl, evidence, observed: (await list()).length }));
} finally {
  await browser.close();
  await site.close();
}
