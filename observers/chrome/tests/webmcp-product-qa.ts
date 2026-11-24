// Standalone product journey: real browser/extension and agent HTTP, not a test harness.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from '@playwright/test';
import { buildApp } from '../../../service/app.js';

const mode = process.env.WEBMCP_QA_MODE ?? 'native';
assert.ok(['native', 'polyfill', 'combined'].includes(mode));
const root = resolve('../..');
const home = resolve(root, 'IGNORED/webmcp-qa', mode);
const port = 17765;
await mkdir(home, { recursive: true });
const evidence: string[] = [];
function observed(message: string) { evidence.push(message); console.log(message); }
async function eventually(check: () => Promise<boolean>, label: string) {
  for (let i = 0; i < 150; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  throw new Error('QA did not converge: ' + label);
}
const site = createServer((_request, response) => { response.writeHead(200, { 'content-type': 'text/html' }); response.end('<!doctype html><title>WebMCP QA</title><h1>Live tool fixture</h1>'); });
await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${(site.address() as { port: number }).port}/tools`;
const id = 'web:' + new URL(url).host + '/tools';
const extension = join(home, 'extension');
await mkdir(extension, { recursive: true });
for (const item of ['manifest.json', 'dist', 'icons', 'options.html', 'panel.html']) await cp(resolve(item), join(extension, item), { recursive: true });
if (mode === 'combined') {
  for (const file of ['injector.js', 'injectable-page.js', 'webmcp-polyfill-source.js']) {
    await cp(resolve('../../../injectable-webmcp-polyfill/observers/chrome/dist', file), join(extension, 'dist', file));
  }
}
const stores: string[] = [];
if (mode === 'combined') {
  const store = join(home, 'store'); stores.push(store);
  await mkdir(join(store, 'fixture'), { recursive: true });
  await writeFile(join(store, 'fixture/tools.js'), `window.qaRegistration = new AbortController(); await document.modelContext.registerTool({ name: 'fixture_tool', description: 'Visible QA action', inputSchema: { type: 'object' }, execute: ({value}) => { document.title = value; return {value}; } }, { signal: window.qaRegistration.signal });`);
  await writeFile(join(store, 'index.json'), JSON.stringify({ name: 'qa', artifacts: [{ name: 'fixture', type: 'webmcp', match: ['web:127.0.0.1:*/**'], path: 'fixture' }] }));
}
let app = buildApp({ home: join(home, 'service'), port, artifactStores: stores, clientRoot: resolve('../../client/dist'), logLevel: 'info' });
await app.listen({ host: '127.0.0.1', port });
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launchPersistentContext(await mkdtemp(join(home, 'profile-')), { channel: 'chromium', headless: true,
  args: [...(mode === 'native' ? ['--enable-features=WebMCP'] : []), `--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
try {
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  const diagnostics: string[] = [];
  worker.on('console', message => diagnostics.push(message.text()));
  await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
  const page = await browser.newPage();
  if (mode === 'polyfill') await page.addInitScript({ path: resolve('../../../injectable-webmcp-polyfill/observers/chrome/vendor/webmcp-polyfill/polyfill.js') });
  const pageNetwork: string[] = [];
  page.on('request', request => { if (request.url().startsWith(origin + '/rook/')) pageNetwork.push(request.url()); });
  page.on('pageerror', error => console.log('page error:', error.message));
  await page.goto(url);
  const detail = async () => (await (await fetch(origin + '/rook/environments/detail?environment_id=' + encodeURIComponent(id))).json());
  const bundle = async () => (await detail()).capabilities?.find((c: any) => c.type === 'webmcp');
  const tools = async () => (await bundle())?.tools ?? [];
  const register = async (label: string) => page.evaluate(`(async () => {
    const model = document.modelContext;
    window.qaRegistration?.abort();
    window.qaRegistration = new AbortController();
    await model.registerTool({ name: 'fixture_tool', description: 'Visible QA action', inputSchema: { type: 'object' },
      execute: ({ value }) => { document.title = value; return { value, label: ${JSON.stringify(label)} }; } }, { signal: window.qaRegistration.signal });
  })()`);
  if (mode !== 'combined') {
    assert.deepEqual(await tools(), []);
    await register('first');
    await page.evaluate(() => history.pushState({}, '', '#discover'));
  }
  await eventually(async () => (await tools()).length === 1, 'live discovery');
  observed(mode + ': live definition discovered with registration_id');
  const first = (await tools())[0]; assert.equal(typeof first.registration_id, 'string');
  const skillPath = join((await bundle()).path, 'SKILL.md');
  const skill = await readFile(skillPath, 'utf8');
  const shell = /```sh\n([\s\S]*?)\n```/.exec(skill)![1]!.replace('"args": {}', '"args": {"value":"agent HTTP invocation"}');
  const invocation = await promisify(execFile)('/bin/sh', ['-c', shell]);
  assert.equal(JSON.parse(invocation.stdout).isError, false);
  assert.equal(await page.title(), 'agent HTTP invocation');
  observed('Generated SKILL.md curl → service → extension relay → Tool changed visible title');
  const call = (registrationId: string) => fetch(origin + '/rook/webmcp/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id, tool_name: 'fixture_tool', registration_id: registrationId, args: { value: 'fresh registration invocation' } }) });
  const db = new DatabaseSync(join(home, 'service/rook.sqlite'));
  const presence = () => db.prepare('SELECT last_activated_at time FROM environments WHERE environment_id=?').get(id)!.time;
  const before = presence();
  await register('replacement');
  await eventually(async () => (await tools())[0]?.registration_id !== first.registration_id && (await tools()).length === 1, 'same-name replacement');
  assert.equal(presence(), before, 'tool mutation must not activate');
  assert.equal(db.prepare("SELECT count(*) n FROM artifacts WHERE type='webmcp'").get()!.n, 0);
  assert.equal((await call(first.registration_id)).status, 404);
  assert.equal(await page.title(), 'agent HTTP invocation', 'stale invocation has no effect');
  assert.equal((await call((await tools())[0].registration_id)).status, 200);
  observed('Same-name replacement rejected old handle (404/no effect); new handle ran; mutation left presence unchanged; SQLite has zero WebMCP rows');
  db.close();
  const client = await browser.newPage();
  await client.goto(origin + '/rook/client/environments/' + encodeURIComponent(id) + '/webmcp');
  await client.getByText('fixture_tool', { exact: true }).waitFor();
  await client.screenshot({ path: join(home, 'live-tools.png') });
  await page.evaluate(() => (window as any).qaRegistration.abort());
  await eventually(async () => !(await bundle()), 'final removal');
  assert.equal(existsSync(skillPath), false);
  await client.getByText('No connected WebMCP tools', { exact: true }).waitFor({ timeout: 10000 });
  await client.screenshot({ path: join(home, 'removed-tools.png') });
  observed('Final removal deleted capability/generated file and open UI showed no connected tools');
  await register('readded'); await page.evaluate(() => history.pushState({}, '', '#readd'));
  await eventually(async () => (await tools()).length === 1, 're-add');
  assert.equal((await call((await tools())[0].registration_id)).status, 200);
  observed('Empty → late registration → tools → empty → re-add → HTTP invocation succeeded');
  await page.close();
  await eventually(async () => !(await bundle()), 'close cleanup');
  assert.equal(existsSync(skillPath), false);
  await app.close();
  app = buildApp({ home: join(home, 'service'), port, artifactStores: stores, clientRoot: resolve('../../client/dist') });
  await app.listen({ host: '127.0.0.1', port });
  assert.equal(await bundle(), undefined);
  assert.deepEqual(pageNetwork, []);
  assert.ok(!diagnostics.join('\n').includes(first.registration_id));
  observed('Page close + service restart retained environment but no live tools/files; no page-origin Rook network or handle-bearing diagnostics');
  await writeFile(join(home, 'evidence.json'), JSON.stringify({ mode, id, port, observations: evidence }, null, 2));
} finally {
  await browser.close(); await app.close(); await new Promise<void>(resolve => site.close(() => resolve()));
}
