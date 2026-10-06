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
    assert.equal(response.statusCode, 204);
    const detail = await app.inject('/rook/environments/detail?environment_id=web%3Aexample.com');
    assert.equal(detail.statusCode, 200);
    assert.deepEqual(detail.json(), { environment_id: 'web:example.com', capabilities: [], reminders: [], metadata: { title: 'Example' } });
    const db = new DatabaseSync(join(home, 'rook.sqlite'), { readOnly: true });
    assert.equal(db.prepare('SELECT count(*) AS n FROM environments').get()!.n, 1);
    assert.equal(db.prepare('SELECT content_json FROM artifacts WHERE type=? AND personal=0').get('metadata')!.content_json, '{"title":"Example"}');
    assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 1);
    db.close();
  } finally { await app.close(); rmSync(home, { recursive: true, force: true }); }
});

import { existsSync, readFileSync, mkdirSync, symlinkSync, realpathSync } from 'node:fs';
import type { TestContext } from 'node:test';

function fixture(t: TestContext, options = {}) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-test-')));
  const app = buildApp({ home, logLevel: 'silent', ...options });
  t.after(async () => { await app.close(); rmSync(home, { recursive: true, force: true }); });
  const post = (payload: unknown, route = 'activate') => app.inject({ method: 'POST', url: `/rook/environments/${route}`, payload: payload as object });
  const get = (id = 'web:a/b') => app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`);
  return { home, app, post, get };
}
const header = (name: string) => `name: ${name}\ndescription: Example\ncustom:\n  nested: [one, two]\n`;
const skill = (name: string, extra: Record<string, string> = {}) => ({ type: 'skill', files: { 'SKILL.md': `---\n${header(name)}---\nInstructions`, ...extra } });

test('upserts A after A+B retain B; empty/omitted values retain and metadata replaces', async t => {
  const { post, get, app, home } = fixture(t);
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'old.md': 'old', 'scripts/run.sh': 'touch NEVER_EXECUTED' }), skill('b'), { type: 'llms_txt', text: '# Site' }], reminders: 'Remember', metadata: { title: 'Before' } })).statusCode, 204);
  let detail = (await get()).json();
  assert.equal(detail.capabilities.length, 3);
  assert.deepEqual(detail.capabilities.map((c: any) => c.name).sort(), ['a', 'b', 'llms.txt']);
  const a = detail.capabilities.find((c: any) => c.type === 'skill' && c.files['old.md']);
  assert.equal(readFileSync(join(a.path, 'old.md'), 'utf8'), 'old');
  assert.equal(existsSync(join(home, 'NEVER_EXECUTED')), false);
  assert.deepEqual(detail.reminders, [{ name: 'AGENTS.md', personal: false, text: 'Remember', path: join(home, 'reminders', 'web%3Aa%2Fb', 'AGENTS.md') }]);
  const listing = (await app.inject('/rook/environments')).json();
  assert.deepEqual(listing['web:a/b'].find((c: any) => c.header?.includes('name: a\n')), { type: 'skill', name: 'a', path: a.path, header: header('a') });
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [skill('a', { 'new.md': 'new' })] })).statusCode, 204);
  assert.equal(existsSync(join(a.path, 'old.md')), false);
  assert.equal(existsSync(join(a.path, 'scripts')), false);
  assert.equal(readFileSync(join(a.path, 'new.md'), 'utf8'), 'new');
  assert.equal((await post({ environment_id: 'web:a/b', capabilities: [], reminders: '', metadata: {} })).statusCode, 204);
  detail = (await get()).json();
  assert.equal(detail.capabilities.length, 3);
  assert.equal(detail.reminders[0].text, 'Remember');
  assert.deepEqual(detail.metadata, {});
  assert.equal((await post({ environment_id: 'web:a/b', reminders: 'Replaced' })).statusCode, 204);
  detail = (await get()).json();
  assert.equal(detail.reminders.length, 1);
  assert.equal(detail.reminders[0].text, 'Replaced');
});

test('four endpoints, all filters, deactivation and restart keep saved data/files', async t => {
  const { app, home, post, get } = fixture(t);
  assert.equal((await get('missing')).statusCode, 404);
  assert.equal((await post({ environment_id: 'missing' }, 'deactivate')).statusCode, 204);
  await post({ environment_id: 'web:a/b', capabilities: [skill('a')] });
  await post({ environment_id: 'empty' });
  const path = (await get()).json().capabilities[0].path;
  assert.equal((await post({ environment_id: 'web:a/b' }, 'deactivate')).statusCode, 204);
  for (const [query, ids] of [ ['', ['empty']], ['?active=true&inactive=false', ['empty']], ['?active=false&inactive=true', ['web:a/b']], ['?active=true&inactive=true', ['empty', 'web:a/b']], ['?active=false&inactive=false', []] ] as const) {
    assert.deepEqual(Object.keys((await app.inject('/rook/environments' + query)).json()).sort(), [...ids]);
  }
  assert.equal(existsSync(join(path, 'SKILL.md')), true);
  assert.equal((await get()).statusCode, 200);
  await app.close();
  const restarted = buildApp({ home, logLevel: 'silent' });
  t.after(() => restarted.close());
  assert.deepEqual((await restarted.inject('/rook/environments')).json(), {});
  assert.equal(Object.keys((await restarted.inject('/rook/environments?active=false&inactive=true')).json()).length, 2);
  assert.equal((await restarted.inject('/rook/environments/detail?environment_id=web%3Aa%2Fb')).json().capabilities.length, 1);
  assert.equal((await restarted.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:a/b' } })).statusCode, 204);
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
  for (const url of ['/rook/environments?active=1', '/rook/environments?inactive=yes', '/rook/environments?active=true&active=false', '/rook/environments/detail', '/rook/environments?unknown=yes']) assert.equal((await app.inject(url)).statusCode, 400, url);
  assert.equal((await post({ environment_id: 'x', metadata: {} }, 'deactivate')).statusCode, 400);
});

test('reversible IDs do not collide, including on case-insensitive filesystems', async t => {
  const { post, get } = fixture(t);
  const ids = ['web:a/b', 'web:a-b', 'web:A/b', 'web:a%2Fb', '.', '..', '__proto__', 'web:é'];
  const paths = [];
  for (const environment_id of ids) {
    assert.equal((await post({ environment_id, capabilities: [skill('a')] })).statusCode, 204);
    const path = (await get(environment_id)).json().capabilities[0].path;
    assert.equal(decodeURIComponent(path.split('/').at(-2)), environment_id);
    paths.push(path.toLowerCase());
  }
  assert.equal(new Set(paths).size, ids.length);
});

test('materialization failure preserves SQLite for retry, keeps last-good active env, and rejects symlink escapes', async t => {
  const { post, get, app, home } = fixture(t);
  const outside = mkdtempSync(join(tmpdir(), 'rook-outside-'));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  const target = join(home, 'capabilities', 'web%3Aa%2Fb');
  symlinkSync(outside, target);
  const payload = { environment_id: 'web:a/b', capabilities: [skill('a')] };
  assert.equal((await post(payload)).statusCode, 500);
  assert.equal((await get()).statusCode, 200);
  assert.deepEqual((await app.inject('/rook/environments')).json(), {});
  assert.equal(existsSync(join(outside, 'a')), false);
  rmSync(target);
  assert.equal((await post({ environment_id: 'web:a/b' })).statusCode, 204);
  const path = (await get()).json().capabilities[0].path;
  symlinkSync(outside, join(path, 'escape'));
  // Re-activation failure of an already-active env keeps last-good presence.
  assert.equal((await post(payload)).statusCode, 500);
  assert.deepEqual(Object.keys((await app.inject('/rook/environments')).json()), ['web:a/b']);
  assert.equal((await get()).statusCode, 200);
  rmSync(join(path, 'escape'));
  assert.equal((await post(payload)).statusCode, 204);
});

test('observer writes preserve and separately materialize seeded personal artifacts', async t => {
  const { home, post, get } = fixture(t);
  await post({ environment_id: 'x' });
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  insert.run('x', 'skill', 'a', 1, JSON.stringify(skill('a').files));
  insert.run('x', 'reminder', 'AGENTS.md', 1, JSON.stringify('Personal text'));
  insert.run('x', 'metadata', 'metadata', 1, JSON.stringify({ private: true }));
  assert.equal((await post({ environment_id: 'x', capabilities: [skill('a')], reminders: 'Observer text', metadata: { observer: true } })).statusCode, 204);
  const detail = (await get('x')).json();
  assert.equal(detail.capabilities.length, 2);
  assert.equal(new Set(detail.capabilities.map((c: any) => c.path)).size, 2);
  assert.equal(detail.reminders.length, 2);
  for (const reminder of detail.reminders) assert.equal(readFileSync(reminder.path, 'utf8'), reminder.text);
  assert.equal(db.prepare('SELECT content_json FROM artifacts WHERE type=? AND personal=1').get('metadata')!.content_json, '{"private":true}');
  db.close();
});
