import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../app.js';
import { removeTestHome } from './cleanup.js';

const id = 'web:fixture.local/catalog';
const tool = (name: string, description = name) => ({ name, description, registration_id: 'registration-' + name, inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } });

function fixture(t: TestContext, options: { port?: number } = {}) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-live-')));
  const app = buildApp({ home, port: options.port ?? 17665, logLevel: 'silent' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  const headers = { host: `127.0.0.1:${options.port ?? 17665}` };
  const register = async () => (await app.inject({ method: 'POST', url: '/rook/webmcp/register', headers, payload: { environment_id: id } })).json().document_token as string;
  const diff = (body: object) => app.inject({ method: 'PUT', url: '/rook/webmcp/tools', headers, payload: { environment_id: id, ...body } });
  const detail = async () => (await app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json();
  const listedCapabilities = async () => ((await app.inject('/rook/environments')).json() as { environment_id: string; capabilities: any[] }[]).find(row => row.environment_id === id)?.capabilities;
  const activate = (payload: object = {}) => app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: id, ...payload } });
  return { home, app, headers, register, diff, detail, listedCapabilities, activate };
}

test('activation no longer accepts a webmcp capability', async t => {
  const { activate } = fixture(t);
  const response = await activate({ capabilities: [{ type: 'webmcp', tools: [{ name: 'x', description: '', registration_id: 'registration-x' }] }] });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, 'INVALID_INPUT');
});

test('register, diff, detail/list merge, SKILL.md generation and no SQLite write or presence change', async t => {
  const { home, activate, register, diff, detail, listedCapabilities } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  const activatedAt = db.prepare('SELECT last_activated_at AS time FROM environments WHERE environment_id=?').get(id)!.time;
  const token = await register();
  assert.equal((await diff({ document_token: token, revision: 1, added: [tool('query')] })).statusCode, 204);
  const before = await detail();
  const web = before.capabilities.find((c: any) => c.type === 'webmcp');
  assert.deepEqual(web.tools, [tool('query')]);
  assert.match(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), /### `query`/);
  const listing = (await listedCapabilities())?.find((c: any) => c.type === 'webmcp');
  assert.equal(listing?.path, web.path);
  assert.equal(listing?.tools, undefined, 'list is not detailed');
  assert.equal(db.prepare("SELECT count(*) n FROM artifacts WHERE type='webmcp'").get()!.n, 0, 'webmcp is never written to SQLite');
  assert.equal(db.prepare('SELECT last_activated_at AS time FROM environments WHERE environment_id=?').get(id)!.time, activatedAt, 'a diff never bumps presence');
});

test('updated and removed entries are applied; the final removal deletes the generated tree and the capability', async t => {
  const { activate, register, diff, detail } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  const token = await register();
  await diff({ document_token: token, revision: 1, added: [tool('a'), tool('b')] });
  assert.equal((await diff({ document_token: token, revision: 2, updated: [tool('a', 'changed')], removed: ['b'] })).statusCode, 204);
  const web = (await detail()).capabilities.find((c: any) => c.type === 'webmcp');
  assert.deepEqual(web.tools, [tool('a', 'changed')]);
  assert.equal((await diff({ document_token: token, revision: 3, removed: ['a'] })).statusCode, 204);
  const after = await detail();
  assert.equal(after.capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  assert.ok(!existsSync(web.path), 'the generated tree is removed, not left stale');
});

test('empty -> tools -> empty -> tools: late re-registration is rediscovered from empty', async t => {
  const { activate, register, diff, detail } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  let token = await register();
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  await diff({ document_token: token, revision: 1, added: [tool('first')] });
  assert.deepEqual((await detail()).capabilities.find((c: any) => c.type === 'webmcp').tools, [tool('first')]);
  await diff({ document_token: token, revision: 2, removed: ['first'] });
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  // A fresh registration (navigation/reconnect) always resyncs from empty: a
  // revision picked up from the previous session (as if continuing a counter)
  // is a gap against the new session and must not be accepted.
  token = await register();
  const continued = await diff({ document_token: token, revision: 3, added: [tool('second')] });
  assert.equal(continued.statusCode, 409); assert.equal(continued.json().error.code, 'REVISION_GAP');
  token = await register();
  assert.equal((await diff({ document_token: token, revision: 1, added: [tool('second')] })).statusCode, 204);
  assert.deepEqual((await detail()).capabilities.find((c: any) => c.type === 'webmcp').tools, [tool('second')]);
});

test('stale document token, stale revision and a revision gap are rejected without corrupting the catalog', async t => {
  const { activate, register, diff, detail } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  const token = await register();
  await diff({ document_token: token, revision: 1, added: [tool('a')] });
  const stolen = await diff({ document_token: 'forged', revision: 2, added: [tool('b')] });
  assert.equal(stolen.statusCode, 409); assert.equal(stolen.json().error.code, 'STALE_DOCUMENT');
  const duplicate = await diff({ document_token: token, revision: 1, added: [tool('b')] });
  assert.equal(duplicate.statusCode, 409); assert.equal(duplicate.json().error.code, 'STALE_REVISION');
  assert.deepEqual((await detail()).capabilities.find((c: any) => c.type === 'webmcp').tools, [tool('a')], 'rejected diffs never change the catalog');
  const gap = await diff({ document_token: token, revision: 5, added: [tool('c')] });
  assert.equal(gap.statusCode, 409); assert.equal(gap.json().error.code, 'REVISION_GAP');
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined, 'a gap invalidates the whole session, not a partial catalog');
  assert.equal((await diff({ document_token: token, revision: 6, added: [tool('c')] })).statusCode, 409, 'the old token is gone after the gap released the session');
});

test('a diff naming the same tool in two of added/updated/removed is rejected as ambiguous', async t => {
  const { register, diff } = fixture(t);
  const token = await register();
  const ambiguous = await diff({ document_token: token, revision: 1, added: [tool('a')], removed: ['a'] });
  assert.equal(ambiguous.statusCode, 400);
});

test('an oversized catalog is rejected and never applied', async t => {
  const { activate, register, diff, detail } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  const token = await register();
  const huge = Array.from({ length: 300 }, (_, i) => tool(String(i)));
  assert.equal((await diff({ document_token: token, revision: 1, added: huge })).statusCode, 400);
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined);
});

test('registration alone makes the environment known (detail works) even before any activation, with capabilities tracking live tools', async t => {
  const { home, register, diff, detail } = fixture(t);
  const token = await register();
  const bare = await detail();
  assert.deepEqual(bare.capabilities, []);
  assert.equal(bare.last_activated_at, null, 'registering alone is not an activation');
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.equal(db.prepare("SELECT count(*) n FROM artifacts WHERE environment_id=?").get(id)!.n, 0, 'no artifact content is written for a bare registration');
  await diff({ document_token: token, revision: 1, added: [tool('a')] });
  assert.deepEqual((await detail()).capabilities.find((c: any) => c.type === 'webmcp').tools, [tool('a')]);
  await diff({ document_token: token, revision: 2, removed: ['a'] });
  assert.deepEqual((await detail()).capabilities, [], 'emptying the catalog hides the capability again, but the environment stays known');
});

test('disconnecting the owner releases the session and removes the generated tree', async t => {
  const { app, headers, activate, register, diff, detail } = fixture(t);
  await activate({ metadata: { title: 'Fixture' } });
  const token = await register();
  await diff({ document_token: token, revision: 1, added: [tool('a')] });
  const web = (await detail()).capabilities.find((c: any) => c.type === 'webmcp');
  assert.ok(existsSync(web.path));
  assert.equal((await app.inject({ method: 'POST', url: '/rook/webmcp/release', headers, payload: { environment_id: id, document_token: token } })).statusCode, 204);
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  assert.ok(!existsSync(web.path));
});

test('legacy SQLite webmcp rows from an earlier install are purged at startup and never reappear as live', async t => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-legacy-')));
  t.after(() => removeTestHome(home));
  // Simulate a pre-refactor installation: a saved webmcp artifact row and its
  // materialized generated tree, with no live gateway owner behind it at all.
  let app = buildApp({ home, port: 17665, logLevel: 'silent' });
  await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: id, metadata: { title: 'Legacy' } } });
  await app.close();
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  db.prepare('INSERT INTO artifacts(environment_id,type,name,personal,content_json) VALUES(?,?,?,?,?)').run(id, 'webmcp', 'webmcp', 0, JSON.stringify({ type: 'webmcp', tools: [tool('ghost')] }));
  db.close();
  const encoded = encodeURIComponent(id).replace(/%[0-9A-F]{2}|[A-Z.!'()*]/g, token => token.startsWith('%') ? token : `%${token.charCodeAt(0).toString(16).toUpperCase()}`);
  const webmcpDir = join(home, 'capabilities', encoded, 'webmcp');
  mkdirSync(webmcpDir, { recursive: true });
  writeFileSync(join(webmcpDir, 'SKILL.md'), '---\nname: "webmcp"\n---\nstale');
  app = buildApp({ home, port: 17665, logLevel: 'silent' });
  t.after(async () => app.close());
  const detail = await (await app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json();
  assert.equal(detail.capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  assert.ok(!existsSync(webmcpDir), 'the orphaned generated tree is removed at startup');
  const verify = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => verify.close());
  assert.equal(verify.prepare("SELECT count(*) n FROM artifacts WHERE type='webmcp'").get()!.n, 0);
});
