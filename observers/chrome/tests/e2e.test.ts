import { removeTestHome } from '../../../service/tests/cleanup.js';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { buildApp } from '../../../service/app.js';
import { webId } from '../src/core.js';
import { fixture } from './fixture.js';

test('unpacked MV3 observer activates hierarchy in real service and deactivates shared levels', { timeout: 90000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'rook-chrome-e2e-'));
  const profile = await mkdtemp(join(tmpdir(), 'rook-chrome-profile-'));
  const site = await fixture();
  let service = buildApp({ home });
  let browser: Awaited<ReturnType<typeof chromium.launchPersistentContext>> | undefined;
  try {
    const address = await service.listen({ host: '127.0.0.1', port: 0 });
    const port = Number(new URL(address).port);
    const extension = fileURLToPath(new URL('../', import.meta.url));
    browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
    const list = async () => (await (await fetch(address + '/rook/environments')).json()) as Record<string, unknown>;
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port, attentionThreshold: 30 }), port);
    const stale = 'web:stripe.com';
    await fetch(address + '/rook/environments/activate', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ environment_id: stale }) });
    await worker.evaluate(async port => { await chrome.storage.local.set({ servicePort: port + 1 }); await chrome.storage.local.set({ servicePort: port }); }, port);
    await assertEventually(async () => !(stale in await list()));
    assert.equal(await worker.evaluate(origin => chrome.permissions.contains({ origins: [origin + '/*'] }), site.base), true, 'fixture site access granted');
    const first = await browser.newPage();
    const pageUrl = site.base + '/project/no-file/doc';
    await first.goto(pageUrl);
    const expected = [webId(site.base), webId(site.base + '/project/no-file'), webId(pageUrl)];
    await assertEventually(async () => { const activeList = await list(); return expected.every(id => id in activeList); });
    const active = await list();
    assert.deepEqual(Object.keys(active).sort(), expected.sort());
    assert.ok(!(webId(site.base + '/project') in active));
    const root = await (await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(expected[0]))).json() as { capabilities: {type: string; text: string; path: string}[]; metadata: {url: string; title: string} };
    assert.equal(root.capabilities[0].type, 'llms_txt');
    assert.match(root.capabilities[0].text, /Root fixture/);
    assert.match(await readFile(root.capabilities[0].path, 'utf8'), /Root fixture/);
    assert.equal(root.metadata.url, site.base);
    assert.equal(root.metadata.title, 'Nested fixture page');
    const second = await browser.newPage();
    await second.goto(site.base + '/project/no-file/other');
    await assertEventually(async () => webId(site.base + '/project/no-file/other') in await list());
    await first.close();
    await assertEventually(async () => !(webId(pageUrl) in await list()));
    assert.ok(expected[0] in await list(), 'shared ancestor stays active');
    await second.close();
    await assertEventually(async () => Object.keys(await list()).length === 0);
    const missing = await browser.newPage();
    await missing.goto(site.base + '/project/no-file/missing');
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.ok(!(webId(site.base + '/project/no-file/missing') in await list()), '404 must not activate');
    await missing.close();
    for (const path of ['/project/no-file/notes.txt', '/project/no-file/file.pdf']) {
      const document = await browser.newPage();
      await document.goto(site.base + path);
      await assertEventually(async () => webId(site.base + path) in await list());
      await document.close();
      await assertEventually(async () => !(webId(site.base + path) in await list()));
    }
    const spa = await browser.newPage();
    await spa.goto(pageUrl);
    await assertEventually(async () => webId(pageUrl) in await list());
    await spa.evaluate(() => history.pushState({}, '', '/project/no-file/spa'));
    await assertEventually(async () => webId(site.base + '/project/no-file/spa') in await list());
    await spa.close();
    await worker.evaluate(async () => chrome.storage.local.set({ attentionThreshold: 0.2 }));
    const viewed = await browser.newPage();
    await viewed.goto(pageUrl);
    await assertEventually(async () => webId(pageUrl) in await list());
    await new Promise(resolve => setTimeout(resolve, 400));
    await viewed.goto('about:blank');
    assert.ok(webId(pageUrl) in await list(), 'genuinely viewed page persists after leaving');
    await worker.evaluate(async () => chrome.storage.local.set({ attentionThreshold: 30 }));
    await service.close();
    const offline = await browser.newPage();
    await offline.goto(pageUrl);
    await assertEventually(async () => worker.evaluate(async () => (await chrome.storage.local.get('serviceUnreachable')).serviceUnreachable === true));
    const options = await browser.newPage();
    await options.goto(new URL('/options.html', worker.url()).href);
    assert.match(await options.locator('[role="status"]').innerText(), /unreachable/i);
    await options.locator('[name="activationDwell"]').fill('31');
    await options.getByRole('button', { name: 'Save settings' }).click();
    assert.match(await options.getByRole('alert').innerText(), /30 seconds/i);
    service = buildApp({ home });
    await service.listen({ host: '127.0.0.1', port });
    await offline.bringToFront();
    await offline.reload();
    await assertEventually(async () => webId(pageUrl) in await list());
  } finally {
    await browser?.close();
    await service.close();
    await site.close();
    removeTestHome(home);
    await rm(profile, { recursive: true, force: true });
  }
});
async function assertEventually(predicate: () => Promise<boolean>) {
  for (let attempt = 0; attempt < 100; attempt++) { if (await predicate()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail('Expected service state did not appear within 10 seconds');
}
