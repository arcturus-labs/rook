import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { buildApp } from '../../../service/app.js';
import { removeTestHome } from '../../../service/tests/cleanup.js';
import { fixture } from './fixture.js';
import { pageIdentity } from '../src/webmcp-owner.js';

async function eventually(check: () => Promise<boolean>, what: string) {
  for (let i = 0; i < 150; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail(`${what} did not converge`);
}

// Real Chromium with native WebMCP: a store-held package registers a tool in the
// page's main world, the existing relay publishes it, and a call goes through Rook.
test('a store package is injected into the matching page, published by the relay and callable; reactivation does not inject again', { timeout: 90_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'rook-inject-home-'));
  const profile = await mkdtemp(join(tmpdir(), 'rook-inject-profile-'));
  const storeRoot = await mkdtemp(join(tmpdir(), 'rook-inject-store-'));
  const site = await fixture();
  const url = site.base + '/project/no-file/doc', id = pageIdentity(url)!;
  await mkdir(join(storeRoot, 'greeter'));
  await writeFile(join(storeRoot, 'greeter/tools.js'), `
    await document.modelContext.registerTool({ name: 'e2e_greet', description: 'Greet', inputSchema: { type: 'object', properties: {} },
      execute: () => ({ greeting: 'hello from injected package' }) }, { signal });
    window.__installs = (window.__installs ?? 0) + 1;`);
  await writeFile(join(storeRoot, 'index.json'), JSON.stringify({ name: 'e2e-store', artifacts: [{ name: 'greeter', type: 'webmcp', match: ['web:127.0.0.1:*/**'], path: 'greeter' }] }));
  const app = buildApp({ home, port: 17665, artifactStores: [storeRoot] });
  let browser: Awaited<ReturnType<typeof chromium.launchPersistentContext>> | undefined;
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const extension = fileURLToPath(new URL('../', import.meta.url));
    browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', args: ['--enable-features=WebMCP', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
    const consoleLines: string[] = [];
    worker.on('console', message => consoleLines.push(message.text()));
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), Number(new URL(address).port));
    const page = await browser.newPage();
    await page.goto(url);
    const call = async () => (await (await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ environment_id: id, tool_name: 'e2e_greet', registration_id: (await (await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(id))).json()).capabilities?.find((c: any) => c.type === 'webmcp')?.tools[0]?.registration_id, args: {} }) })).json());
    await eventually(async () => (await call()).content?.greeting === 'hello from injected package', 'injected tool call');
    assert.equal(await page.evaluate(() => (window as any).__installs), 1);
    const installLines = () => consoleLines.map(line => { try { return JSON.parse(line); } catch { return {}; } }).filter(line => line.operation === 'injectable.install');
    // Ancestor levels return the same package; the page marker makes those skips.
    assert.deepEqual(installLines().filter(line => line.outcome === 'installed').map(line => [line.package, line.store]), [['greeter', 'e2e-store']]);
    // A later activation of the same document finds the marker and skips.
    await page.evaluate(() => history.pushState({}, '', '#again'));
    await page.bringToFront();
    await worker.evaluate(() => chrome.alarms.create('rook-reactivate', { when: Date.now() + 100 }));
    const before = installLines().length;
    await eventually(async () => installLines().length > before, 'skip on reactivation');
    assert.ok(installLines().slice(before).every(line => line.outcome === 'skipped'));
    assert.equal(await page.evaluate(() => (window as any).__installs), 1);
    assert.doesNotMatch(consoleLines.join('\n'), /hello from injected|127\.0\.0\.1/);
  } finally {
    await browser?.close(); await app.close(); await site.close();
    removeTestHome(home); await rm(profile, { recursive: true, force: true }); await rm(storeRoot, { recursive: true, force: true });
  }
});
