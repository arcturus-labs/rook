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
import { fixture, fixtureSkills } from './fixture.js';
import { agentSkillsPath } from '../src/agent-skills-index.js';

test('unpacked MV3 observer activates the focused hierarchy in the real service', { timeout: 90000 }, async () => {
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
    await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
    assert.equal(await worker.evaluate(origin => chrome.permissions.contains({ origins: [origin + '/*'] }), site.base), true, 'fixture site access granted');
    const first = await browser.newPage();
    const pageUrl = site.base + '/project/no-file/doc';
    await first.goto(pageUrl);
    const expected = [webId(site.base), webId(site.base + '/project/no-file'), webId(pageUrl)];
    await assertEventually(async () => { const activeList = await list(); return expected.every(id => id in activeList); });
    const active = await list();
    assert.deepEqual(Object.keys(active).sort(), expected.sort());
    assert.ok(!(webId(site.base + '/project') in active));
    const detail = async (id: string) => (await (await fetch(address + '/rook/environments/detail?environment_id=' + encodeURIComponent(id))).json()) as
      { capabilities: { type: string; name: string; text?: string; path: string; files?: Record<string, string> }[]; metadata: { url: string; title: string } };
    const root = await detail(expected[0]!);
    assert.equal(root.capabilities[0]!.type, 'llms_txt');
    assert.match(root.capabilities[0]!.text!, /Root fixture/);
    assert.match(await readFile(root.capabilities[0]!.path, 'utf8'), /Root fixture/);
    assert.equal(root.metadata.url, site.base);
    assert.equal(root.metadata.title, 'Nested fixture page');
    // Published single-file skills land on the level that published them, with
    // the exact served document materialized as that skill's SKILL.md.
    const rootSkills = root.capabilities.filter(capability => capability.type === 'skill');
    assert.deepEqual(rootSkills.map(capability => capability.name), ['root-skill']);
    assert.equal(rootSkills[0]!.files!['SKILL.md'], fixtureSkills.root);
    assert.equal(await readFile(join(rootSkills[0]!.path, 'SKILL.md'), 'utf8'), fixtureSkills.root);
    const project = await detail(expected[1]!);
    assert.deepEqual(project.capabilities.map(capability => capability.type).sort(), ['llms_txt', 'skill']);
    const projectSkill = project.capabilities.find(capability => capability.type === 'skill')!;
    assert.equal(projectSkill.name, 'project-skill');
    assert.equal(await readFile(join(projectSkill.path, 'SKILL.md'), 'utf8'), fixtureSkills.project);
    // A digest that does not match the served bytes is rejected, and an archive
    // entry is skipped without ever being downloaded, while the valid skill and
    // llms.txt of the same index still activate.
    assert.equal(root.capabilities.some(capability => capability.name === 'tampered-skill'), false);
    assert.equal(root.capabilities.some(capability => capability.name === 'zipped-skill'), false);
    assert.ok(site.requests.includes('/.well-known/agent-skills/tampered-skill.md'));
    assert.equal(site.requests.includes('/.well-known/agent-skills/zipped.zip'), false);
    assert.ok(site.requests.includes('/' + agentSkillsPath));
    // The leaf activates with no published artifacts of its own.
    assert.deepEqual((await detail(expected[2]!)).capabilities, []);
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
    }
    const spa = await browser.newPage();
    await spa.goto(pageUrl);
    await assertEventually(async () => webId(pageUrl) in await list());
    await spa.evaluate(() => history.pushState({}, '', '/project/no-file/spa'));
    await assertEventually(async () => webId(site.base + '/project/no-file/spa') in await list());
    await spa.close();
    await service.close();
    const offline = await browser.newPage();
    await offline.goto(pageUrl).catch(() => {});
    await offline.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await assertEventually(async () => worker.evaluate(async () => (await chrome.storage.local.get('serviceUnreachable')).serviceUnreachable === true));
    const options = await browser.newPage();
    await options.goto(new URL('/options.html', worker.url()).href);
    await options.evaluate(() => { (document.querySelector('input[name="observerReactivatePeriodSeconds"]') as HTMLInputElement).value = '0'; });
    await options.evaluate(() => { document.querySelector('#settings')!.dispatchEvent(new Event('submit', { cancelable: true })); });
    assert.match(await options.getByRole('alert').innerText(), /whole number/i);
    await options.evaluate(port => {
      (document.querySelector('input[name="observerReactivatePeriodSeconds"]') as HTMLInputElement).value = '60';
      (document.querySelector('input[name="servicePort"]') as HTMLInputElement).value = String(port);
      document.querySelector('#settings')!.dispatchEvent(new Event('submit', { cancelable: true }));
    }, port);
    assert.match(await options.locator('[role="status"]').innerText(), /saved/i);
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
