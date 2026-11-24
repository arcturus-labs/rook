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

async function eventually(check: () => Promise<boolean>, what: string) {
  for (let i = 0; i < 150; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail(`${what} did not converge`);
}

// Real Chromium with native WebMCP left disabled (no --enable-features=WebMCP): the bundled
// fallback polyfill is the only way document.modelContext can exist here. Two store-held
// packages share the one fallback install, calling a tool directly against the page's
// document.modelContext proves it actually works (not merely that the injection resolved),
// reactivation does not reinstall, and a fresh navigation starts over.
test('without native WebMCP, injectable packages install the fallback polyfill, run and reuse it, and a navigation starts fresh', { timeout: 90_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'rook-polyfill-home-'));
  const profile = await mkdtemp(join(tmpdir(), 'rook-polyfill-profile-'));
  const storeRoot = await mkdtemp(join(tmpdir(), 'rook-polyfill-store-'));
  const site = await fixture();
  const url = site.base + '/project/no-file/doc';
  await mkdir(join(storeRoot, 'greeter'));
  await mkdir(join(storeRoot, 'counter'));
  await writeFile(join(storeRoot, 'greeter/tools.js'), `
    await document.modelContext.registerTool({ name: 'e2e_greet', description: 'Greet', inputSchema: { type: 'object', properties: {} },
      execute: () => ({ greeting: 'hello from the fallback' }) }, { signal });
    window.__greeterInstalls = (window.__greeterInstalls ?? 0) + 1;`);
  await writeFile(join(storeRoot, 'counter/tools.js'), `
    await document.modelContext.registerTool({ name: 'e2e_count', description: 'Count', inputSchema: { type: 'object', properties: {} },
      execute: () => ({ count: 42 }) }, { signal });
    window.__counterInstalls = (window.__counterInstalls ?? 0) + 1;`);
  await writeFile(join(storeRoot, 'index.json'), JSON.stringify({ name: 'e2e-polyfill-store', artifacts: [
    { name: 'greeter', type: 'webmcp', match: ['web:127.0.0.1:*/**'], path: 'greeter' },
    { name: 'counter', type: 'webmcp', match: ['web:127.0.0.1:*/**'], path: 'counter' }] }));
  const app = buildApp({ home, port: 17666, artifactStores: [storeRoot] });
  let browser: Awaited<ReturnType<typeof chromium.launchPersistentContext>> | undefined;
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const extension = fileURLToPath(new URL('../', import.meta.url));
    // No --enable-features=WebMCP: document.modelContext does not exist natively in this profile.
    browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium',
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
    const consoleLines: string[] = [];
    worker.on('console', message => consoleLines.push(message.text()));
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), Number(new URL(address).port));
    const page = await browser.newPage();
    await page.goto(url);
    assert.equal(await page.evaluate(() => 'modelContext' in document), false, 'no native context before injection');

    const installLines = () => consoleLines.map(line => { try { return JSON.parse(line); } catch { return {}; } }).filter(line => line.operation === 'injectable.install');
    await eventually(async () => installLines().filter(line => line.outcome === 'installed').length >= 2, 'both packages installed via the fallback');
    assert.deepEqual(installLines().filter(line => line.outcome === 'installed').map(line => line.package).sort(), ['counter', 'greeter']);
    assert.equal(await page.evaluate(() => 'modelContext' in document), true, 'the fallback installed a context');

    // Call both tools directly against the page's own document.modelContext: proof the
    // fallback is a real, working WebMCP context, not just a resolved registration promise.
    // executeTool() returns a JSON-serialized string, per the polyfill's documented contract.
    const greetResult = await page.evaluate(async () => {
      const tools = await (document as any).modelContext.getTools();
      const tool = tools.find((t: any) => t.name === 'e2e_greet');
      return document.modelContext.executeTool(tool);
    });
    assert.equal(JSON.parse(greetResult).greeting, 'hello from the fallback');
    const countResult = await page.evaluate(async () => {
      const tools = await (document as any).modelContext.getTools();
      const tool = tools.find((t: any) => t.name === 'e2e_count');
      return document.modelContext.executeTool(tool);
    });
    assert.equal(JSON.parse(countResult).count, 42);
    assert.equal(await page.evaluate(() => (window as any).__greeterInstalls), 1);
    assert.equal(await page.evaluate(() => (window as any).__counterInstalls), 1);

    // Reactivation of the same document finds both markers and skips; the fallback itself
    // is also not reinstalled (its own marker stays 'installed', never attempted twice).
    await page.evaluate(() => history.pushState({}, '', '#again'));
    await page.bringToFront();
    await worker.evaluate(() => chrome.alarms.create('rook-reactivate', { when: Date.now() + 100 }));
    const beforeReactivate = installLines().length;
    await eventually(async () => installLines().length > beforeReactivate, 'skip lines after reactivation');
    assert.ok(installLines().slice(beforeReactivate).every(line => line.outcome === 'skipped'));
    assert.equal(await page.evaluate(() => (window as any).__greeterInstalls), 1);
    assert.equal(await page.evaluate(() => (window as any).__counterInstalls), 1);

    // A fresh navigation is a fresh document: the fallback and both packages install again.
    const beforeNavigate = installLines().length;
    await page.goto(url + '?nav=2');
    await eventually(async () => installLines().filter((line, index) => index >= beforeNavigate && line.outcome === 'installed').length >= 2, 'reinstall after navigation');
    assert.equal(await page.evaluate(() => (window as any).__greeterInstalls), 1);
    assert.equal(await page.evaluate(() => (window as any).__counterInstalls), 1);

    assert.doesNotMatch(consoleLines.join('\n'), /hello from the fallback|127\.0\.0\.1/);
  } finally {
    await browser?.close(); await app.close(); await site.close();
    removeTestHome(home); await rm(profile, { recursive: true, force: true }); await rm(storeRoot, { recursive: true, force: true });
  }
});

// A page that already has its own document.modelContext (native or page-provided) is never
// touched by the fallback: same object identity, no duplicate catalog. Verified entirely in the
// page, independent of the live-WebMCP relay (its main-world polyfill bridge is separate work).
test('an existing page-provided context is preserved; the fallback never runs and the package registers on it', { timeout: 60_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'rook-polyfill-home-'));
  const profile = await mkdtemp(join(tmpdir(), 'rook-polyfill-profile-'));
  const storeRoot = await mkdtemp(join(tmpdir(), 'rook-polyfill-store-'));
  const site = await fixture();
  const url = site.base + '/project/no-file/doc';
  await mkdir(join(storeRoot, 'greeter'));
  await writeFile(join(storeRoot, 'greeter/tools.js'), `
    await document.modelContext.registerTool({ name: 'e2e_greet', description: 'Greet', inputSchema: { type: 'object', properties: {} },
      execute: () => ({ greeting: 'hello from the page context' }) }, { signal });`);
  await writeFile(join(storeRoot, 'index.json'), JSON.stringify({ name: 'e2e-polyfill-store', artifacts: [
    { name: 'greeter', type: 'webmcp', match: ['web:127.0.0.1:*/**'], path: 'greeter' }] }));
  const app = buildApp({ home, port: 17667, artifactStores: [storeRoot] });
  let browser: Awaited<ReturnType<typeof chromium.launchPersistentContext>> | undefined;
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const extension = fileURLToPath(new URL('../', import.meta.url));
    browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium',
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
    const consoleLines: string[] = [];
    worker.on('console', message => consoleLines.push(message.text()));
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), Number(new URL(address).port));
    const page = await browser.newPage();
    // A minimal page-provided context, installed before the extension's injection can run.
    await page.addInitScript(() => {
      const tools = new Map<string, any>();
      (document as any).modelContext = {
        __pageOwn: true,
        async registerTool(tool: any, _options: any) { tools.set(tool.name, tool); },
        async getTools() { return [...tools.values()].map(tool => ({ name: tool.name })); },
        async executeTool(tool: any) { return tools.get(tool.name).execute({}); },
      };
    });
    await page.goto(url);
    const installLines = () => consoleLines.map(line => { try { return JSON.parse(line); } catch { return {}; } }).filter(line => line.operation === 'injectable.install');
    await eventually(async () => installLines().some(line => line.outcome === 'installed'), 'package registers on the existing page context');
    // This test's page-provided stub context returns results unserialized, unlike the real polyfill.
    const result = await page.evaluate(async () => {
      const tools = await (document as any).modelContext.getTools();
      const tool = tools.find((t: any) => t.name === 'e2e_greet');
      return (document as any).modelContext.executeTool(tool);
    });
    assert.equal(result.greeting, 'hello from the page context');
    assert.equal(await page.evaluate(() => (document as any).modelContext.__pageOwn), true, 'the page-provided context was never replaced');
  } finally {
    await browser?.close(); await app.close(); await site.close();
    removeTestHome(home); await rm(profile, { recursive: true, force: true }); await rm(storeRoot, { recursive: true, force: true });
  }
});
