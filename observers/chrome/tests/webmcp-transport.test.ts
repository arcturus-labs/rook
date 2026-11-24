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
    // All Rook network traffic, including incoming dispatch, belongs to the
    // extension worker, never a website/content-script network context.
    const pageResultRequests: string[] = [];
    const watchResults = (target: { on(event: 'request', handler: (request: { url(): string }) => void): void }) =>
      target.on('request', request => { if (request.url().startsWith(address + '/rook/')) pageResultRequests.push(new URL(request.url()).pathname); });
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
    const callJson = async () => (await (await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', registration_id: (await tools())?.find((tool: any) => tool.name === 'set_label')?.registration_id, args: { value: 'changed through Rook' } }) })).json());
    assert.deepEqual(await callJson(), { isError: false, content: { owner: 'first', value: 'changed through Rook' } });
    assert.equal(await page.title(), 'changed through Rook');
    const duplicate = await browser.newPage(); watchResults(duplicate); await duplicate.goto(url + '?duplicate=1'); await install(duplicate, 'second');
    await duplicate.bringToFront(); assert.equal((await callJson()).content.owner, 'first');
    await page.close();
    await eventually(async () => (await callJson()).content.owner === 'second');
    await app.close(); app = buildApp({ home, port }); await app.listen({ host: '127.0.0.1', port });
    await eventually(async () => (await callJson()).content.owner === 'second');
    // A real MV3 worker stop disconnects the Port. The document must register
    // afresh on wake, rather than retaining a phantom stream or replaying calls.
    const cdp = await browser.newCDPSession(duplicate);
    const targets = await cdp.send('Target.getTargets');
    const workerTarget = targets.targetInfos.find(target => target.type === 'service_worker' && target.url === worker.url());
    assert.ok(workerTarget);
    const oldToken = await worker.evaluate(async () => (await chrome.storage.session.get('webMcpOwners')).webMcpOwners[0]?.token);
    await cdp.send('Target.closeTarget', { targetId: workerTarget.targetId });
    await eventually(async () => {
      for (const candidate of browser!.serviceWorkers()) {
        try {
          const token = await candidate.evaluate(async () => (await chrome.storage.session.get('webMcpOwners')).webMcpOwners[0]?.token);
          if (token && token !== oldToken) return true;
        } catch { /* Old worker is terminating. */ }
      }
      return false;
    });
    await eventually(async () => (await callJson()).content.owner === 'second');
    await cdp.detach();
    await duplicate.evaluate(() => (window as any).registration.abort());
    // An empty snapshot clears the tools and the capability disappears (no phantom chip).
    await eventually(async () => (await tools()) === undefined);
    await eventually(async () => {
      const removed = await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', registration_id: (await tools())?.find((tool: any) => tool.name === 'set_label')?.registration_id, args: { value: 'removed tool' } }) });
      assert.equal(removed.status, 503);
      // Port/SSE teardown may settle an in-flight call as disconnect first.
      return (await removed.json()).content.code === 'page_unavailable';
    });
    await install(duplicate, 'rediscovered');
    // A normal history/focus/periodic refresh discovers newly registered tools.
    await duplicate.evaluate(() => history.pushState({}, '', '#refresh'));
    await eventually(async () => (await callJson()).content.owner === 'rediscovered');
    assert.deepEqual(pageResultRequests, [], 'no Rook connection or submission comes from the page origin');
    await duplicate.close();
    await eventually(async () => {
      const response = await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'set_label', registration_id: (await tools())?.find((tool: any) => tool.name === 'set_label')?.registration_id, args: { value: 'closed page' } }) });
      assert.equal(response.status, 503);
      return (await response.json()).content.code === 'page_unavailable';
    });
    // Hermetic public-address HTTPS document: unlike a localhost fixture, it
    // exercises the website-to-loopback permission boundary without live web.
    const httpsPage = await browser.newPage(), httpsUrl = 'https://rook-webmcp-test.invalid/tools';
    watchResults(httpsPage);
    await httpsPage.route('**/*', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>HTTPS tools</title>' }));
    const permissions = await browser.newCDPSession(httpsPage);
    for (const name of ['local-network-access', 'local-network', 'loopback-network'] as const) {
      await permissions.send('Browser.setPermission', { permission: { name }, setting: 'denied', origin: new URL(httpsUrl).origin });
    }
    await httpsPage.goto(httpsUrl); await install(httpsPage, 'denied-site');
    assert.equal(await httpsPage.evaluate(async () => (await navigator.permissions.query({ name: 'loopback-network' as PermissionName })).state), 'denied');
    await httpsPage.evaluate(() => history.pushState({}, '', '#discover'));
    const httpsId = pageIdentity(httpsUrl)!;
    await eventually(async () => {
      const detail = await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(httpsId));
      return detail.ok && (await detail.json()).capabilities.some((capability: any) => capability.type === 'webmcp');
    });
    const httpsCall = await fetch(address + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ environment_id: httpsId, tool_name: 'set_label', registration_id: (await (await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(httpsId))).json()).capabilities.find((c: any) => c.type === 'webmcp').tools[0].registration_id, args: { value: 'works with permission denied' } }) });
    assert.equal(httpsCall.status, 200); assert.equal((await httpsCall.json()).content.owner, 'denied-site');
    assert.equal(await httpsPage.title(), 'works with permission denied');
    assert.deepEqual(pageResultRequests, [], 'HTTPS page with local access denied makes no Rook requests');
    await permissions.detach(); await httpsPage.close();
  } finally {
    await browser?.close(); await app.close(); await site.close(); removeTestHome(home); await rm(profile, { recursive: true, force: true });
  }
});
