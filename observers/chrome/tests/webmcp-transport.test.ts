import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { buildApp } from '../../../service/app.js';
import { removeTestHome } from '../../../service/tests/cleanup.js';
import { fixture } from './fixture.js';
import { pageIdentity } from '../src/webmcp-owner.js';
async function eventually(check: () => Promise<boolean>) {
  for (let i = 0; i < 100; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail('WebMCP transport state did not converge');
}
test('native page → elected observer → SSE → HTTP invocation; dynamic removal, handoff and restart', { timeout: 60_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'rook-webmcp-browser-'));
  const profile = await mkdtemp(join(tmpdir(), 'rook-webmcp-profile-'));
  const site = await fixture(); let app = buildApp({ home, port: 17665 });
  let browser: Awaited<ReturnType<typeof chromium.launchPersistentContext>> | undefined;
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const port = Number(new URL(address).port);
    const extension = fileURLToPath(new URL('../', import.meta.url));
    browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', args: ['--enable-features=WebMCP', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
    // Results must leave through the extension worker: a request the page itself
    // issues to the loopback result route is the regression this guards.
    const pageResultRequests: string[] = [];
    const watchResults = (target: { on(event: 'request', handler: (request: { url(): string }) => void): void }) =>
      target.on('request', request => { if (request.url().includes('/rook/webmcp/result')) pageResultRequests.push(request.url()); });
    const page = await browser.newPage(); const url = site.base + '/project/no-file/doc'; const id = pageIdentity(url)!;
    watchResults(page);
    await page.goto(url);
    // Registration is site behavior; execution below is exclusively Rook HTTP,
    // never page.webmcp/Playwright execution or direct executeTool.
    const install = async (target: typeof page, label: string) => target.evaluate(`(async () => {
      const model = document.modelContext;
      if (!model) throw new Error('Native WebMCP flag unavailable');
      window.registration = new AbortController();
      await model.registerTool({ name: 'set_label', description: 'Set visible label', inputSchema: { type: 'object', properties: { value: { type: 'string' } }, required: ['value'] }, execute: ({ value }) => { document.title = value; return { owner: ${JSON.stringify(label)}, value }; } }, { signal: window.registration.signal });
    })()`);
    await install(page, 'first');
    const tools = async () => {
      const response = await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(id));
      if (!response.ok) return undefined;
      return (await response.json()).capabilities.find((c: any) => c.type === 'webmcp')?.tools;
    };
    await eventually(async () => (await tools())?.some((t: any) => t.name === 'set_label'));
    const callJson = async () => (await (await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', args: { value: 'changed through Rook' } }) })).json());
    assert.deepEqual(await callJson(), { isError: false, content: { owner: 'first', value: 'changed through Rook' } });
    assert.equal(await page.title(), 'changed through Rook');
    const duplicate = await browser.newPage(); watchResults(duplicate); await duplicate.goto(url + '?duplicate=1'); await install(duplicate, 'second');
    await duplicate.bringToFront(); assert.equal((await callJson()).content.owner, 'first');
    await page.close();
    await eventually(async () => (await callJson()).content.owner === 'second');
    await app.close(); app = buildApp({ home, port }); await app.listen({ host: '127.0.0.1', port });
    await eventually(async () => (await callJson()).content.owner === 'second');
    await duplicate.evaluate(() => (window as any).registration.abort());
    // An empty snapshot clears the tools and the capability disappears (no phantom chip).
    await eventually(async () => (await tools()) === undefined);
    const removed = await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', args: { value: 'removed tool' } }) });
    assert.equal(removed.status, 503);
    assert.equal((await removed.json()).content.code, 'page_unavailable');
    await install(duplicate, 'rediscovered');
    // A normal history/focus/periodic refresh discovers newly registered tools.
    await duplicate.evaluate(() => history.pushState({}, '', '#refresh'));
    await eventually(async () => (await callJson()).content.owner === 'rediscovered');
    assert.deepEqual(pageResultRequests, [], 'no result submission comes from the page origin');
    await duplicate.close();
    await eventually(async () => {
      const response = await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', args: { value: 'closed page' } }) });
      assert.equal(response.status, 503);
      return (await response.json()).content.code === 'page_unavailable';
    });
  } finally {
    await browser?.close(); await app.close(); await site.close(); removeTestHome(home); await rm(profile, { recursive: true, force: true });
  }
});
