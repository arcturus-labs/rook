import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, readFileSync, existsSync, symlinkSync, rmSync, statSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../app.js';
import { removeTestHome } from './cleanup.js';
import { activation } from '../services/environment/validation.js';

const id = 'web:fixture.local/catalog';
const tool = (name: string, description = name) => ({ name, description, inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } });
const bundle = (...tools: ReturnType<typeof tool>[]) => ({ type: 'webmcp', tools });
const skill = (name: string, body = 'Ordinary skill') => ({ type: 'skill', files: { 'SKILL.md': `---\nname: ${name}\ndescription: Example\n---\n${body}` } });
function fixture(t: TestContext) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-')));
  const app = buildApp({ home, port: 17665, logLevel: 'silent' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  const send = (method: 'POST' | 'PUT', payload: object) => app.inject({ method, url: '/rook/environments/activate', payload: { environment_id: id, ...payload } });
  const detail = async () => (await app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json();
  const listed = async (query = '') => ((await app.inject('/rook/environments' + query)).json() as { environment_id: string; capabilities: any[] }[]);
  const listedCapabilities = async () => (await listed()).find(row => row.environment_id === id)?.capabilities;
  return { home, app, send, detail, listed, listedCapabilities };
}

test('webmcp raw bundle persists while generated files/list/detail use configured origin', async t => {
  const { home, send, detail, listedCapabilities } = fixture(t);
  const raw = bundle(tool('query'), tool('update'));
  assert.equal((await send('POST', { capabilities: [raw, skill('other')] })).statusCode, 200);
  const result = await detail();
  const web = result.capabilities.find((c: any) => c.type === 'webmcp');
  assert.deepEqual(web.tools, raw.tools);
  assert.equal(web.name, 'webmcp');
  assert.equal(web.files, undefined);
  assert.match(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), /127\.0\.0\.1:17665\/rook\/webmcp\/call-tool/);
  assert.ok(!existsSync(join(web.path, 'references')));
  assert.match(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), /### `query`/);
  const listing = (await listedCapabilities())!.find((c: any) => c.type === 'webmcp');
  assert.equal(listing.path, web.path);
  assert.match(listing.header, /name: "webmcp"/);
  assert.equal(listing.tools, undefined);
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  t.after(() => db.close());
  const saved = db.prepare("SELECT content_json FROM artifacts WHERE type='webmcp'").get()!.content_json as string;
  assert.deepEqual(JSON.parse(saved), raw);
  assert.ok(!saved.includes('SKILL.md') && !saved.includes('curl'));
  assert.equal(statSync(join(home, 'capabilities')).mode & 0o777, 0o300);
});

test('PUT merges exact tool names but replaces complete matching definitions; POST snapshot removes tools; omissions preserve artifacts', async t => {
  const { send, detail } = fixture(t);
  assert.equal((await send('POST', { capabilities: [bundle({ ...tool('a'), annotations: { readOnlyHint: true } } as any, tool('A')), skill('one'), skill('two'), { type: 'llms_txt', text: 'old' }], reminders: 'old', metadata: { old: 1, keep: true } })).statusCode, 200);
  assert.equal((await send('PUT', { capabilities: [bundle(tool('a', 'changed'), tool('b')), skill('one', 'changed'), { type: 'llms_txt', text: 'new' }], reminders: 'new', metadata: { new: 2 } })).statusCode, 200);
  let result = await detail();
  const tools = result.capabilities.find((c: any) => c.type === 'webmcp').tools;
  assert.deepEqual(new Map(tools.map((v: any) => [v.name, v])), new Map([tool('a', 'changed'), tool('A'), tool('b')].map(v => [v.name, v])));
  assert.deepEqual(result.metadata, { new: 2 });
  assert.equal(result.reminders[0].text, 'new');
  assert.equal(result.capabilities.find((c: any) => c.name === 'one').files['SKILL.md'], skill('one', 'changed').files['SKILL.md']);
  assert.equal(result.capabilities.find((c: any) => c.name === 'two').files['SKILL.md'], skill('two').files['SKILL.md']);
  assert.equal(result.capabilities.find((c: any) => c.type === 'llms_txt').text, 'new');
  for (const method of ['POST', 'PUT'] as const) {
    assert.equal((await send(method, { capabilities: [], reminders: '' })).statusCode, 200);
    assert.deepEqual((await detail()).capabilities, result.capabilities);
  }
  assert.equal((await send('PUT', { capabilities: [bundle()] })).statusCode, 200);
  assert.deepEqual((await detail()).capabilities, result.capabilities);
  assert.equal((await send('POST', { capabilities: [bundle(tool('b'))] })).statusCode, 200);
  result = await detail();
  const web = result.capabilities.find((c: any) => c.type === 'webmcp');
  assert.deepEqual(web.tools, [tool('b')]);
  assert.deepEqual(readdirSync(web.path), ['SKILL.md']);
  assert.equal(result.capabilities.length, 4);
  assert.equal((await send('POST', { capabilities: [bundle()], metadata: {} })).statusCode, 200);
  assert.deepEqual((await detail()).metadata, {});
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'webmcp'), undefined);
  assert.ok(!existsSync(web.path));
});

test('public POST/PUT preserve personal artifacts and restart retains raw definitions, files and presence', async t => {
  const { home, app, send, detail } = fixture(t);
  await send('POST', { capabilities: [bundle(tool('public')), skill('companion')] });
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  const insert = db.prepare('INSERT INTO artifacts(environment_id,type,name,personal,content_json) VALUES(?,?,?,?,?)');
  insert.run(id, 'webmcp', 'webmcp', 1, JSON.stringify(bundle(tool('private'))));
  insert.run(id, 'skill', 'companion', 1, JSON.stringify(skill('companion', 'Personal').files));
  insert.run(id, 'llms_txt', 'llms.txt', 1, JSON.stringify('Personal llms.txt'));
  insert.run(id, 'reminder', 'AGENTS.md', 1, JSON.stringify('Personal reminder'));
  insert.run(id, 'metadata', 'metadata', 1, JSON.stringify({ private: true }));
  db.close();
  for (const method of ['POST', 'PUT'] as const) assert.equal((await send(method, { capabilities: [bundle(tool('public', method)), skill('companion', method), { type: 'llms_txt', text: method }], reminders: method, metadata: { method } })).statusCode, 200);
  const before = await detail();
  const web = before.capabilities.filter((c: any) => c.type === 'webmcp');
  assert.equal(new Set(web.map((c: any) => c.path)).size, 2);
  assert.deepEqual(web.find((c: any) => c.tools[0].name === 'private').tools, [tool('private')]);
  assert.equal(before.capabilities.filter((c: any) => c.type === 'skill').length, 2);
  assert.ok(before.capabilities.some((c: any) => c.text === 'Personal llms.txt'));
  assert.equal(before.reminders.find((r: any) => r.personal).text, 'Personal reminder');
  const stored = new DatabaseSync(join(home, 'rook.sqlite'));
  assert.deepEqual(JSON.parse(stored.prepare("SELECT content_json FROM artifacts WHERE type='metadata' AND personal=1").get()!.content_json as string), { private: true });
  stored.close();
  await app.close();
  const restarted = buildApp({ home, port: 27665, logLevel: 'silent' });
  t.after(() => restarted.close());
  // Presence survives restart inside the window; saved raw definitions are unchanged.
  assert.deepEqual(((await restarted.inject('/rook/environments')).json() as { environment_id: string }[]).map(row => row.environment_id), [id]);
  assert.deepEqual((await restarted.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json(), before);
  assert.equal((await restarted.inject({ method: 'PUT', url: '/rook/environments/activate', payload: { environment_id: id } })).statusCode, 200);
  assert.match(readFileSync(join(web[0].path, 'SKILL.md'), 'utf8'), /127\.0\.0\.1:27665/);
});

test('invalid webmcp requests, schemas, JSON and limits fail before artifact or lifecycle writes', async t => {
  const { home, app, send } = fixture(t);
  const invalid = [
    { type: 'webmcp' }, { type: 'webmcp', tools: {} }, { ...bundle(), files: {} },
    bundle(tool('a'), tool('a')), bundle({ ...tool('a'), name: '' }), bundle({ ...tool('a'), name: '\ud800' }),
    bundle({ ...tool('a'), description: 3 } as any), bundle({ ...tool('a'), inputSchema: [] } as any),
    bundle({ ...tool('a'), inputSchema: { type: 'not-a-type' } } as any),
    bundle({ ...tool('a'), inputSchema: { properties: { x: { type: 123 } } } } as any),
    bundle({ ...tool('a'), inputSchema: { required: 'x' } } as any),
    bundle({ ...tool('a'), inputSchema: { $schema: 'https://example.invalid/unknown-dialect' } } as any),
    bundle({ ...tool('a'), outputSchema: { type: 'invalid' } } as any),
    bundle({ ...tool('a'), execute: 'not serializable discovery' } as any),
    bundle({ ...tool('a'), window: {} } as any),
    bundle(tool('x'.repeat(1025))), bundle(...Array.from({ length: 257 }, (_, i) => tool(String(i)))),
  ];
  let nested: any = {}; for (let i = 0; i < 70; i++) nested = { nested };
  invalid.push(bundle({ ...tool('a'), annotations: nested } as any));
  for (const capability of invalid) for (const method of ['POST', 'PUT'] as const) {
    const response = await send(method, { capabilities: [skill('must-not-save'), capability] });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'INVALID_INPUT');
  }
  for (const method of ['POST', 'PUT'] as const) {
    assert.equal((await send(method, { capabilities: [bundle(), bundle()] })).statusCode, 400);
    assert.equal((await send(method, { capabilities: [bundle(tool('a', 'x'.repeat(1024 * 1024)))] })).statusCode, 413);
    assert.equal((await app.inject({ method, url: '/rook/environments/activate', headers: { 'content-type': 'application/json' }, payload: '{bad' })).statusCode, 400);
  }
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.equal(db.prepare('SELECT count(*) n FROM environments').get()!.n, 0);
  for (const value of [undefined, NaN, () => {}, new Date()]) assert.throws(() => activation({ environment_id: id, capabilities: [bundle({ ...tool('a'), extra: value } as any)] }));
});

test('supported schemas/descriptive fields round-trip without remote fetching; concurrent PUTs do not lose tools', async t => {
  const { send, detail } = fixture(t);
  const raw = { type: 'webmcp', tools: [
    { name: 'no-schema', description: '', annotations: { title: '雪' } },
    { name: 'boolean', description: 'false', inputSchema: false },
    { name: 'remote', description: 'ref', inputSchema: { $ref: 'https://example.invalid/schema' }, outputSchema: { type: 'array', items: { type: 'string' } } },
    { name: 'modern', description: '2020', inputSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'array', prefixItems: [{ type: 'string' }] } },
    { name: 'draft7', description: 'Tuple items', inputSchema: { $schema: 'http://json-schema.org/draft-07/schema#', type: 'array', items: [{ type: 'string' }] } },
    { name: 'draft2019', description: '2019', inputSchema: { $schema: 'https://json-schema.org/draft/2019-09/schema', type: 'object', unevaluatedProperties: false } },
  ] };
  assert.equal((await send('POST', { capabilities: [raw] })).statusCode, 200);
  assert.deepEqual((await detail()).capabilities[0].tools, raw.tools);
  const responses = await Promise.all(Array.from({ length: 10 }, (_, i) => send('PUT', { capabilities: [bundle(tool(`concurrent-${i}`))] })));
  assert.ok(responses.every(response => response.statusCode === 200));
  assert.equal((await detail()).capabilities[0].tools.length, 16);
});

test('merged bundle limits roll back all supplied artifact changes and preserve activation bookkeeping', async t => {
  const { home, send, detail } = fixture(t);
  assert.equal((await send('POST', { capabilities: [bundle(...Array.from({ length: 256 }, (_, i) => tool(String(i)))), skill('first')] })).statusCode, 200);
  const before = await detail();
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  const bookkeeping = () => db.prepare('SELECT * FROM environments').get();
  const old = bookkeeping();
  assert.equal((await send('PUT', { capabilities: [skill('first', 'not saved'), bundle(tool('overflow'))] })).statusCode, 400);
  assert.deepEqual(await detail(), before);
  assert.deepEqual(bookkeeping(), old);
});

test('generated tree failures retain last-good files and presence bookkeeping, persist raw data for retry', async t => {
  const { home, send, detail, listedCapabilities } = fixture(t);
  assert.equal((await send('POST', { capabilities: [bundle(tool('a'), tool('b'))] })).statusCode, 200);
  const web = (await detail()).capabilities[0];
  const oldSkill = readFileSync(join(web.path, 'SKILL.md'), 'utf8');
  const outside = mkdtempSync(join(tmpdir(), 'rook-webmcp-outside-')); t.after(() => rmSync(outside, { recursive: true, force: true }));
  symlinkSync(outside, join(web.path, 'unsafe'));
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  const before = db.prepare('SELECT * FROM environments').get();
  assert.equal((await send('POST', { capabilities: [bundle(tool('changed'))] })).statusCode, 500);
  assert.deepEqual(db.prepare('SELECT * FROM environments').get(), before);
  assert.deepEqual(JSON.parse(db.prepare("SELECT content_json FROM artifacts WHERE type='webmcp'").get()!.content_json as string), bundle(tool('changed')));
  assert.equal(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), oldSkill);
  assert.deepEqual(readdirSync(outside), []);
  assert.ok(await listedCapabilities());
  rmSync(join(web.path, 'unsafe'));
  assert.equal((await send('PUT', {})).statusCode, 200);
  assert.deepEqual(readdirSync(web.path), ['SKILL.md']);
  assert.match(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), /changed/);
  assert.ok(!readdirSync(join(web.path, '..')).some(name => name.startsWith('.rook-')));
});

test('PUT cannot grow a saved bundle beyond the byte limit', async t => {
  const { send, detail } = fixture(t);
  assert.equal((await send('POST', { capabilities: [bundle(tool('a', 'x'.repeat(550000)))] })).statusCode, 200);
  assert.equal((await send('PUT', { capabilities: [bundle(tool('b', 'y'.repeat(550000)))] })).statusCode, 400);
  assert.equal((await detail()).capabilities[0].tools.length, 1);
});

test('failed generated-tree promotion restores the old complete tree and removes temporary directories', async t => {
  const { send, detail, home } = fixture(t);
  await send('POST', { capabilities: [bundle(tool('a'), tool('b'))] });
  const web = (await detail()).capabilities[0];
  const oldSkill = readFileSync(join(web.path, 'SKILL.md'), 'utf8');
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  const before = db.prepare('SELECT * FROM environments').get();
  const fs = (await import('node:fs')).default;
  const { syncBuiltinESMExports } = await import('node:module');
  const rename = fs.renameSync;
  let failed = false;
  const mocked = t.mock.method(fs, 'renameSync', (source: import('node:fs').PathLike, target: import('node:fs').PathLike) => {
    if (!failed && String(source).includes('.rook-') && target === web.path) {
      failed = true;
      throw Object.assign(new Error('Simulated promotion failure'), { code: 'EIO' });
    }
    return rename(source, target);
  });
  syncBuiltinESMExports();
  try {
    assert.equal((await send('POST', { capabilities: [bundle(tool('new'))] })).statusCode, 500);
  } finally { mocked.mock.restore(); syncBuiltinESMExports(); }
  assert.equal(failed, true);
  assert.equal(readFileSync(join(web.path, 'SKILL.md'), 'utf8'), oldSkill);
  assert.deepEqual(readdirSync(web.path), ['SKILL.md']);
  assert.deepEqual(db.prepare('SELECT * FROM environments').get(), before);
  assert.ok(!readdirSync(join(web.path, '..')).some(name => name.startsWith('.rook-')));
  assert.equal((await send('PUT', {})).statusCode, 200);
});

test('failed materialization and failed bookkeeping outside the window advertise no presence', async t => {
  const { send, detail, home, app } = fixture(t);
  await send('POST', { capabilities: [bundle(tool('a'))] });
  const web = (await detail()).capabilities[0];
  await app.close();
  const restarted = buildApp({ home, port: 17665, logLevel: 'silent' }); t.after(() => restarted.close());
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  // Leave the activity window behind: only a successful activation may restore presence.
  db.prepare('UPDATE environments SET last_activated_at=NULL').run();
  const before = db.prepare('SELECT * FROM environments').get();
  const outside = mkdtempSync(join(tmpdir(), 'rook-webmcp-fail-')); t.after(() => rmSync(outside, { recursive: true, force: true }));
  symlinkSync(outside, join(web.path, 'unsafe'));
  const activate = () => restarted.inject({ method: 'PUT', url: '/rook/environments/activate', payload: { environment_id: id, capabilities: [bundle(tool('b'))] } });
  assert.equal((await activate()).statusCode, 500);
  assert.deepEqual((await restarted.inject('/rook/environments')).json(), []);
  assert.deepEqual(db.prepare('SELECT * FROM environments').get(), before);
  rmSync(join(web.path, 'unsafe'));
  db.exec("CREATE TRIGGER fail_record BEFORE UPDATE ON environments BEGIN SELECT RAISE(ABORT, 'fail'); END");
  assert.equal((await activate()).statusCode, 500);
  assert.deepEqual((await restarted.inject('/rook/environments')).json(), []);
  assert.deepEqual(db.prepare('SELECT * FROM environments').get(), before);
  db.exec('DROP TRIGGER fail_record');
  assert.equal((await activate()).statusCode, 200);
  assert.equal(db.prepare('SELECT activation_session_count n FROM environments').get()!.n, 2);
});

test('WebMCP definitions and schema validation details never appear in service logs', async t => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-logs-')));
  const app = buildApp({ home, port: 17665, logLevel: 'info' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  const secret = 'WEBMCP-private-definition-marker';
  assert.equal((await app.inject({ method: 'PUT', url: '/rook/environments/activate', payload: { environment_id: id, capabilities: [bundle(tool(secret, secret))] } })).statusCode, 200);
  const response = await app.inject({ method: 'PUT', url: '/rook/environments/activate', payload: { environment_id: id, capabilities: [bundle({ ...tool('bad'), inputSchema: { type: secret } } as any)] } });
  assert.equal(response.statusCode, 400);
  await app.close();
  const logs = readdirSync(join(home, 'logs')).filter(name => name.endsWith('.log')).map(name => readFileSync(join(home, 'logs', name), 'utf8')).join('\n');
  assert.ok(!logs.includes(secret));
  assert.ok(logs.includes(String(response.headers['x-request-id'])));
});

test('an empty webmcp bundle is not a capability: no chip source, no files, saved empties are hidden', async t => {
  const { home, app, send, detail, listed, listedCapabilities } = fixture(t);
  const headers = { host: '127.0.0.1:17665' };
  const sync = async (tools: object[]) => {
    const registered = await app.inject({ method: 'POST', url: '/rook/webmcp/register', headers, payload: { environment_id: id } });
    const token = registered.json().document_token;
    assert.equal((await app.inject({ method: 'PUT', url: '/rook/webmcp/tools', headers, payload: { environment_id: id, document_token: token, tools } })).statusCode, 204);
  };
  await send('POST', { capabilities: [bundle(tool('query'))] });
  const path = (await detail()).capabilities.find((c: any) => c.type === 'webmcp').path;
  assert.ok(existsSync(path));
  await sync([]);
  assert.deepEqual((await detail()).capabilities, []);
  assert.deepEqual(await listedCapabilities(), []);
  // An environment whose only bundle is empty carries no artifacts for the list filter.
  assert.deepEqual(await listed('?has_artifacts=true'), []);
  // Rows saved without activation hold an empty bundle: they are hidden without migration.
  const emptyId = 'web:fixture.local/stale';
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  db.prepare('INSERT INTO environments(environment_id) VALUES(?)').run(emptyId);
  db.prepare('INSERT INTO artifacts(environment_id,type,name,personal,content_json) VALUES(?,?,?,?,?)').run(emptyId, 'webmcp', 'webmcp', 0, JSON.stringify(bundle()));
  db.close();
  assert.equal((await listed('?active_within_seconds=9007199254740')).some(row => row.environment_id === emptyId), false);
  assert.deepEqual((await app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(emptyId)}`)).json().capabilities, []);
});
