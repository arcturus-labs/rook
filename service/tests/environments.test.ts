import { removeTestHome } from './cleanup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../app.js';

test('activate persists metadata through HTTP, business services and real SQLite', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-test-')));
  const app = buildApp({ home, logLevel: 'silent' });
  try {
    const response = await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:example.com', metadata: { title: 'Example' } } });
    assert.equal(response.statusCode, 200);
    const detail = await app.inject('/rook/environments/detail?environment_id=web%3Aexample.com');
    assert.equal(detail.statusCode, 200);
    const body = detail.json();
    assert.equal(typeof body.last_activated_at, 'number');
    assert.deepEqual({ ...body, last_activated_at: 0 }, { environment_id: 'web:example.com', last_activated_at: 0, capabilities: [], reminders: [], metadata: { title: 'Example' } });
    const db = new DatabaseSync(join(home, 'rook.sqlite'), { readOnly: true });
    assert.equal(db.prepare('SELECT count(*) AS n FROM environments').get()!.n, 1);
    assert.equal(db.prepare('SELECT content_json FROM artifacts WHERE type=? AND personal=0').get('metadata')!.content_json, '{"title":"Example"}');
    assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 5);
    db.close();
  } finally { await app.close(); removeTestHome(home); }
});

import { existsSync, readFileSync, mkdirSync, symlinkSync, realpathSync, writeFileSync } from 'node:fs';
import type { TestContext } from 'node:test';

function fixture(t: TestContext, options = {}) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-test-')));
  const app = buildApp({ home, logLevel: 'silent', ...options });
  t.after(async () => { await app.close(); removeTestHome(home); });
  const post = (payload: unknown, route = 'activate') => app.inject({ method: 'POST', url: `/rook/environments/${route}`, payload: payload as object });
  const get = (id = 'web:a/b') => app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`);
  const list = async (query = '') => (await app.inject('/rook/environments' + query)).json() as Listed[];
  return { home, app, post, get, list };
}
interface Listed { environment_id: string; last_activated_at: number; capabilities: { type: string; name: string; path: string; header?: string }[] }
const ids = (rows: Listed[]) => rows.map(row => row.environment_id);
const header = (name: string) => `name: ${name}\ndescription: Example\ncustom:\n  nested: [one, two]\n`;
const skill = (name: string, extra: Record<string, string> = {}) => ({ type: 'skill', files: { 'SKILL.md': `---\n${header(name)}---\nInstructions`, ...extra } });

test('upserts A after A+B retain B; empty/omitted values retain and metadata replaces', async t => {
  const { post, get, list, home } = fixture(t);
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'old.md': 'old', 'scripts/run.sh': 'touch NEVER_EXECUTED' }), skill('b'), { type: 'llms_txt', text: '# Site' }], reminders: 'Remember', metadata: { title: 'Before' } })).statusCode, 200);
  let detail = (await get()).json();
  assert.equal(detail.capabilities.length, 3);
  assert.deepEqual(detail.capabilities.map((c: any) => c.name).sort(), ['a', 'b', 'llms.txt']);
  const a = detail.capabilities.find((c: any) => c.type === 'skill' && c.files['old.md']);
  assert.equal(readFileSync(join(a.path, 'old.md'), 'utf8'), 'old');
  assert.equal(existsSync(join(home, 'NEVER_EXECUTED')), false);
  assert.deepEqual(detail.reminders, [{ name: 'AGENTS.md', personal: false, text: 'Remember', path: join(home, 'reminders', 'web%3Aa%2Fb', 'AGENTS.md') }]);
  const [listed] = await list();
  assert.equal(listed!.environment_id, 'web:a/b');
  assert.equal(typeof listed!.last_activated_at, 'number');
  assert.deepEqual(listed!.capabilities.find(c => c.header?.includes('name: a\n')), { type: 'skill', name: 'a', path: a.path, header: header('a') });
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'new.md': 'new' })] })).statusCode, 200);
  assert.equal(existsSync(join(a.path, 'old.md')), false);
  assert.equal(existsSync(join(a.path, 'scripts')), false);
  assert.equal(readFileSync(join(a.path, 'new.md'), 'utf8'), 'new');
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [], reminders: '', metadata: {} })).statusCode, 200);
  detail = (await get()).json();
  assert.equal(detail.capabilities.length, 3);
  assert.equal(detail.reminders[0].text, 'Remember');
  assert.deepEqual(detail.metadata, {});
  assert.equal((await post({ environment_id: 'web:a/b', reminders: 'Replaced' })).statusCode, 200);
  detail = (await get()).json();
  assert.equal(detail.reminders.length, 1);
  assert.equal(detail.reminders[0].text, 'Replaced');
});

test('the activity window lists recent activations newest first and filters by artifacts', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000000 });
  const { home, post, get, list } = fixture(t, { environmentActivationTtlSeconds: 60 });
  assert.equal((await get('missing')).statusCode, 404);
  assert.equal((await post({ environment_id: 'missing' }, 'deactivate')).statusCode, 404);
  await post({ environment_id: 'web:a/b', capabilities: [skill('a')] });
  t.mock.timers.tick(1000);
  await post({ environment_id: 'empty' });
  // Most recently activated first, and an artifact-less visit is tracked like any other.
  assert.deepEqual(ids(await list()), ['empty', 'web:a/b']);
  const [newest, oldest] = await list();
  assert.deepEqual(newest, { environment_id: 'empty', last_activated_at: 1001000, capabilities: [] });
  assert.equal(oldest!.last_activated_at, 1000000);
  assert.equal(oldest!.capabilities.length, 1);
  // has_artifacts defaults to no filter; true keeps only environments carrying a capability.
  assert.deepEqual(ids(await list('?has_artifacts=false')), ['empty', 'web:a/b']);
  assert.deepEqual(ids(await list('?has_artifacts=true')), ['web:a/b']);
  // The boundary is inclusive: elapsed equal to the window is still active.
  assert.deepEqual(ids(await list('?active_within_seconds=1')), ['empty', 'web:a/b']);
  t.mock.timers.tick(1);
  assert.deepEqual(ids(await list('?active_within_seconds=1')), ['empty']);
  // Past the default window nothing is listed, while saved detail and files remain.
  t.mock.timers.tick(60000);
  assert.deepEqual(await list(), []);
  const detail = (await get()).json();
  assert.equal(detail.last_activated_at, 1000000);
  assert.equal(existsSync(join(detail.capabilities[0].path, 'SKILL.md')), true);
  assert.deepEqual(ids(await list('?active_within_seconds=86400')), ['empty', 'web:a/b']);
  // Rows created without activation (WebMCP definition sync) are not activity; detail still answers.
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  db.prepare('INSERT INTO environments(environment_id) VALUES(?)').run('web:synced');
  db.close();
  assert.deepEqual(ids(await list('?active_within_seconds=9007199254740')), ['empty', 'web:a/b']);
  assert.deepEqual((await get('web:synced')).json(), { environment_id: 'web:synced', last_activated_at: null, capabilities: [], reminders: [], metadata: {} });
});

test('persisted activation times restore presence across restart until the window passes', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000000 });
  const { app, home, post } = fixture(t, { environmentActivationTtlSeconds: 60 });
  await post({ environment_id: 'web:a/b', capabilities: [skill('a')] });
  await app.close();
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  t.after(() => db.close());
  const sessions = () => db.prepare('SELECT activation_session_count AS n FROM environments WHERE environment_id=?').get('web:a/b')!.n;
  const restarted = buildApp({ home, logLevel: 'silent', environmentActivationTtlSeconds: 60 });
  assert.deepEqual(ids((await restarted.inject('/rook/environments')).json()), ['web:a/b']);
  assert.equal((await restarted.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:a/b' } })).statusCode, 200);
  assert.equal(sessions(), 1);
  t.mock.timers.tick(61000);
  await restarted.close();
  const later = buildApp({ home, logLevel: 'silent', environmentActivationTtlSeconds: 60 });
  t.after(() => later.close());
  assert.deepEqual((await later.inject('/rook/environments')).json(), []);
  assert.equal((await later.inject('/rook/environments/detail?environment_id=web%3Aa%2Fb')).json().capabilities.length, 1);
  assert.equal((await later.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:a/b' } })).statusCode, 200);
  assert.equal(sessions(), 2);
});

test('invalid payloads and paths are rejected before saving anything', async t => {
  const { post, get, app } = fixture(t);
  const payloads: unknown[] = [null, [], {}, { environment_id: '' }, { environment_id: 'x'.repeat(256) }, { environment_id: '\ud800' },
    { environment_id: 'x', observer_source: 'chrome' }, { environment_id: 'x', metadata: [] }, { environment_id: 'x', reminders: null },
    { environment_id: 'x', capabilities: {} }, { environment_id: 'x', capabilities: [{ type: 'mcp' }] },
    { environment_id: 'x', capabilities: [skill('a'), skill('a')] },
    { environment_id: 'x', capabilities: [{ type: 'llms_txt', text: 'a' }, { type: 'llms_txt', text: 'b' }] },
    ...['../escape', '/tmp/escape', 'a/../../escape', 'a\\escape', 'a//b', './a', 'a/./b', 'a\0b', 'a/'.repeat(600)].map(path => ({ environment_id: 'x', capabilities: [skill('a', { [path]: 'bad' })] })),
    ...['missing', '---\nname: ../bad\n---\ntext', '---\nname: personal\n---\ntext', '---\nname: [bad]\n---', '---\nname: a\nname: b\n---', '---\nname: a\nx: [\n---'].map(text => ({ environment_id: 'x', capabilities: [{ type: 'skill', files: { 'SKILL.md': text } }] })),
    { environment_id: 'x', capabilities: [skill('a', { 'file': 'one', 'file/child': 'two' })] },
    { environment_id: 'x', capabilities: [skill('a', { 'README': 'one', 'readme': 'two' })] },
    { environment_id: 'x', capabilities: [{ type: 'skill', files: { 'SKILL.md': 3 } }] },
  ];
  for (const payload of payloads) {
    const response = await post(payload);
    assert.equal(response.statusCode, 400, JSON.stringify(payload));
    assert.equal(response.json().error.code, 'INVALID_INPUT');
  }
  assert.equal((await get('x')).statusCode, 404);
  for (const url of ['/rook/environments?active=true', '/rook/environments?inactive=true', '/rook/environments?has_artifacts=1', '/rook/environments?has_artifacts=yes',
    '/rook/environments?has_artifacts=true&has_artifacts=false', '/rook/environments?active_within_seconds=0', '/rook/environments?active_within_seconds=-1',
    '/rook/environments?active_within_seconds=1.5', '/rook/environments?active_within_seconds=', '/rook/environments?active_within_seconds=secret',
    '/rook/environments?active_within_seconds=9007199254741', '/rook/environments/detail', '/rook/environments?unknown=yes']) {
    const response = await app.inject(url);
    assert.equal(response.statusCode, 400, url);
    assert.equal(response.json().error.code, 'INVALID_INPUT', url);
  }
  assert.equal((await post({ environment_id: 'x', metadata: {} }, 'deactivate')).statusCode, 404);
});

test('reversible IDs do not collide, including on case-insensitive filesystems', async t => {
  const { post, get } = fixture(t);
  const ids = ['web:a/b', 'web:a-b', 'web:A/b', 'web:a%2Fb', '.', '..', '__proto__', 'web:é'];
  const paths = [];
  for (const environment_id of ids) {
    assert.equal((await post({ environment_id, capabilities: [skill('a')] })).statusCode, 200);
    const path = (await get(environment_id)).json().capabilities[0].path;
    assert.equal(decodeURIComponent(path.split('/').at(-2)), environment_id);
    paths.push(path.toLowerCase());
  }
  assert.equal(new Set(paths).size, ids.length);
});

test('materialization failure preserves SQLite for retry, keeps last-good presence, and rejects symlink escapes', async t => {
  const { post, get, list, home } = fixture(t);
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  t.after(() => db.close());
  const bookkeeping = () => db.prepare('SELECT last_activated_at, activation_session_count FROM environments').get();
  const outside = mkdtempSync(join(tmpdir(), 'rook-outside-'));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  const target = join(home, 'capabilities', 'web%3Aa%2Fb');
  symlinkSync(outside, target);
  const payload = { environment_id: 'web:a/b', capabilities: [skill('a')] };
  assert.equal((await post(payload)).statusCode, 500);
  assert.equal((await get()).statusCode, 200);
  assert.deepEqual({ ...bookkeeping() }, { last_activated_at: null, activation_session_count: 0 });
  assert.deepEqual(await list(), []);
  assert.equal(existsSync(join(outside, 'a')), false);
  rmSync(target);
  assert.equal((await post({ environment_id: 'web:a/b' })).statusCode, 200);
  const path = (await get()).json().capabilities[0].path;
  symlinkSync(outside, join(path, 'escape'));
  const beforeFailure = bookkeeping();
  // Re-activation failure of an already-active env keeps last-good presence.
  assert.equal((await post(payload)).statusCode, 500);
  assert.deepEqual(bookkeeping(), beforeFailure);
  assert.deepEqual(ids(await list()), ['web:a/b']);
  assert.equal((await get()).statusCode, 200);
  rmSync(join(path, 'escape'));
  assert.equal((await post(payload)).statusCode, 200);
});

test('observer writes preserve and separately materialize seeded personal artifacts', async t => {
  const { home, post, get } = fixture(t);
  await post({ environment_id: 'x' });
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  insert.run('x', 'skill', 'a', 1, JSON.stringify(skill('a').files));
  insert.run('x', 'reminder', 'AGENTS.md', 1, JSON.stringify('Personal text'));
  insert.run('x', 'metadata', 'metadata', 1, JSON.stringify({ private: true }));
  assert.equal((await post({ environment_id: 'x', capabilities: [skill('a')], reminders: 'Observer text', metadata: { observer: true } })).statusCode, 200);
  const detail = (await get('x')).json();
  assert.equal(detail.capabilities.length, 2);
  assert.equal(new Set(detail.capabilities.map((c: any) => c.path)).size, 2);
  assert.equal(detail.reminders.length, 2);
  for (const reminder of detail.reminders) assert.equal(readFileSync(reminder.path, 'utf8'), reminder.text);
  assert.equal(db.prepare('SELECT content_json FROM artifacts WHERE type=? AND personal=1').get('metadata')!.content_json, '{"private":true}');
  db.close();
});

import { chmodSync, readdirSync, statSync } from 'node:fs';

test('materialized roots reject owner listings while API paths and lifecycle remain usable', async t => {
  const { home, app, post, get, list } = fixture(t);
  const roots = ['capabilities', 'reminders'].map(name => join(home, name));
  const assertRoots = () => {
    for (const root of roots) {
      assert.equal(statSync(root).mode & 0o777, 0o300);
      // Root can bypass DAC; all other runs must demonstrate actual EACCES.
      if (process.getuid?.() !== 0) assert.throws(() => readdirSync(root), { code: 'EACCES' });
    }
  };
  assertRoots();
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'old.md': 'old' }), { type: 'llms_txt', text: 'Docs' }], reminders: 'Remember' })).statusCode, 200);
  const checkPaths = async () => {
    const [listed] = await list();
    assert.equal(listed!.environment_id, 'web:a/b');
    for (const capability of listed!.capabilities) {
      if (capability.type === 'skill') {
        assert.match(readFileSync(join(capability.path, 'SKILL.md'), 'utf8'), /name: a/);
        assert.equal(statSync(capability.path).mode & 0o777, 0o700);
        assert.ok(readdirSync(capability.path).includes('SKILL.md'));
      } else assert.equal(readFileSync(capability.path, 'utf8'), 'Docs');
    }
    for (const reminder of (await get()).json().reminders) assert.equal(readFileSync(reminder.path, 'utf8'), reminder.text);
    assertRoots();
  };
  await checkPaths();
  assert.equal((await post({ environment_id: 'web:a/b' }, 'deactivate')).statusCode, 404);
  assert.deepEqual(ids(await list()), ['web:a/b']);
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'new.md': 'new' })], reminders: 'Updated' })).statusCode, 200);
  await checkPaths();
  const path = (await get()).json().capabilities.find((c: any) => c.type === 'skill').path;
  assert.equal(existsSync(join(path, 'old.md')), false);
  assert.equal(readFileSync(join(path, 'new.md'), 'utf8'), 'new');
  await app.close();
  // Existing installations also acquire the restriction on startup.
  roots.forEach(root => chmodSync(root, 0o700));
  const restarted = buildApp({ home, logLevel: 'silent' });
  try {
    assertRoots();
    assert.deepEqual(ids((await restarted.inject('/rook/environments')).json()), ['web:a/b']);
    assert.equal((await restarted.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:a/b' } })).statusCode, 200);
    assert.equal(readFileSync(join(path, 'new.md'), 'utf8'), 'new');
  } finally { await restarted.close(); }
});

test('startup rejects symlinked materialization roots without chmodding their targets', t => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-root-link-')));
  t.after(() => removeTestHome(home));
  const outside = join(home, 'outside');
  mkdirSync(outside, { mode: 0o700 });
  for (const name of ['capabilities', 'reminders']) {
    const link = join(home, name);
    symlinkSync(outside, link);
    assert.throws(() => buildApp({ home, logLevel: 'silent' }), /Symlinks/);
    assert.equal(statSync(outside).mode & 0o777, 0o700);
    rmSync(link);
  }
});

test('activation bookkeeping is atomic and starts a new session only outside the window', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000000 });
  const { home, post, get, list, app } = fixture(t, { environmentActivationTtlSeconds: 60 });
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  t.after(() => db.close());
  const row = () => db.prepare('SELECT last_activated_at, activation_session_count FROM environments WHERE environment_id=?').get('x')!;
  await post({ environment_id: 'x' });
  assert.equal(row().activation_session_count, 1);
  assert.equal(row().last_activated_at, 1000000);
  // Elapsed equal to the window continues the session; strictly past it starts a new one.
  t.mock.timers.tick(60000);
  await post({ environment_id: 'x' });
  assert.equal(row().activation_session_count, 1);
  assert.equal(row().last_activated_at, 1060000);
  t.mock.timers.tick(60001);
  await post({ environment_id: 'x' });
  assert.equal(row().activation_session_count, 2);
  const before = { ...row() };
  db.exec("CREATE TRIGGER fail_activation BEFORE UPDATE ON environments BEGIN SELECT RAISE(ABORT, 'fail'); END");
  assert.equal((await post({ environment_id: 'x', reminders: 'saved' })).statusCode, 500);
  assert.deepEqual({ ...row() }, before);
  // A failed bookkeeping write advertises no presence and leaves saved artifacts for retry.
  assert.equal((await post({ environment_id: 'new', reminders: 'retryable' })).statusCode, 500);
  assert.deepEqual(ids(await list()), ['x']);
  assert.equal((await get('new')).json().last_activated_at, null);
  assert.equal((await get('new')).json().reminders[0].text, 'retryable');
  db.exec('DROP TRIGGER fail_activation');
  assert.equal((await post({ environment_id: 'new' })).statusCode, 200);
  assert.deepEqual(ids(await list()), ['new', 'x']);
  assert.equal((await app.inject('/rook/environments/detail?environment_id=x')).json().last_activated_at, row().last_activated_at);
});

test('deactivation route is absent', async t => {
  const { post } = fixture(t);
  assert.equal((await post({ environment_id: 'x' }, 'deactivate')).statusCode, 404);
});

test('activation answers 200 with the store injections bound to the activated id only, for POST and PUT', async t => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-test-')));
  const storeRoot = mkdtempSync(join(tmpdir(), 'rook-store-'));
  t.after(() => { rmSync(storeRoot, { recursive: true, force: true }); });
  mkdirSync(join(storeRoot, 'pkg'));
  writeFileSync(join(storeRoot, 'pkg/tools.js'), 'export default 1;');
  writeFileSync(join(storeRoot, 'index.json'), JSON.stringify({ name: 'test-store', artifacts: [{ name: 'pkg', type: 'webmcp', match: ['web:site.test/**'], path: 'pkg' }] }));
  const app = buildApp({ home, logLevel: 'silent', artifactStores: [storeRoot] });
  t.after(async () => { await app.close(); removeTestHome(home); });
  for (const method of ['POST', 'PUT'] as const) {
    const hit = await app.inject({ method, url: '/rook/environments/activate', payload: { environment_id: 'web:site.test/deep/page' } });
    assert.equal(hit.statusCode, 200);
    const injections = hit.json().injections;
    assert.equal(injections.length, 1);
    assert.deepEqual({ ...injections[0], hash: typeof injections[0].hash }, { name: 'pkg', store: 'test-store', type: 'webmcp', hash: 'string', script: 'export default 1;' });
    // The bare site is not matched by `/**`, and an ancestor activation never inherits.
    const miss = await app.inject({ method, url: '/rook/environments/activate', payload: { environment_id: 'web:site.test' } });
    assert.equal(miss.statusCode, 200);
    assert.deepEqual(miss.json(), { injections: [] });
  }
});
