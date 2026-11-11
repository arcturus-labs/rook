import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, readFileSync, readdirSync, existsSync, symlinkSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../app.js';
import { MaterializedFiles } from '../services/environment/files.js';
import { activation } from '../services/environment/validation.js';
import { removeTestHome } from './cleanup.js';

const id = 'mac:com.example.Editor';
const source = (path = '/Applications/Editor.app/Contents/Resources/Editor.sdef') => ({ path, relative_path: 'Contents/Resources/Editor.sdef', component: 'Editor.app', suites: [{ name: 'Editor Suite', description: 'Published description' }, { name: 'Empty' }], includes: ['file:///System/Library/ScriptingDefinitions/CocoaStandard.sdef'] });
const raw = (sources = [source()]) => ({ type: 'applescript', application_name: 'Editor', sources });
const guidance = (text = '# Publisher\r\nExact text.\n') => ({ type: 'agents_md', text });
const skill = (name: string) => ({ type: 'skill', files: { 'SKILL.md': `---\nname: ${name}\n---\nAuthored` } });
function fixture(t: TestContext, logLevel: 'silent' | 'info' = 'silent') {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-mac-cap-')));
  const app = buildApp({ home, port: 17665, logLevel });
  t.after(async () => { await app.close(); removeTestHome(home); });
  const send = (capabilities?: object[], method: 'POST' | 'PUT' = 'POST') => app.inject({ method, url: '/rook/environments/activate', payload: { environment_id: id, ...(capabilities ? { capabilities } : {}) } });
  const detail = async () => (await app.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json();
  const listed = async () => ((await app.inject('/rook/environments')).json() as { environment_id: string; capabilities: any[] }[]);
  const listedCapabilities = async () => (await listed()).find(row => row.environment_id === id)?.capabilities;
  return { home, app, send, detail, listed, listedCapabilities };
}

test('native types persist raw facts, faithful guidance, list headers and deterministic single-file index', async t => {
  const { home, send, detail, listedCapabilities } = fixture(t);
  const nested = { ...source('/Applications/Editor.app/Contents/Apps/Helper.app/Contents/Resources/H.sdef'), relative_path: 'Contents/Apps/Helper.app/Contents/Resources/H.sdef', component: 'Contents/Apps/Helper.app', suites: [] };
  const payload = raw([source(), nested]);
  assert.equal((await send([guidance(), payload, skill('authored'), { type: 'llms_txt', text: 'legacy' }, { type: 'webmcp', tools: [{ name: 'x', description: '' }] }])).statusCode, 200);
  const caps = (await detail()).capabilities;
  const apple = caps.find((c: any) => c.type === 'applescript');
  const agents = caps.find((c: any) => c.type === 'agents_md');
  assert.equal(agents.name, 'agents.md');
  assert.equal(readFileSync(agents.path, 'utf8'), guidance().text);
  assert.equal(agents.text, guidance().text);
  assert.equal(apple.name, 'applescript');
  assert.deepEqual(apple.sources, payload.sources);
  assert.equal(apple.application_name, 'Editor');
  assert.deepEqual(readdirSync(apple.path), ['SKILL.md']);
  const rendered = readFileSync(join(apple.path, 'SKILL.md'), 'utf8');
  assert.equal(apple.files, undefined);
  assert.match(rendered, /\.sdef files/);
  assert.doesNotMatch(rendered, /SDEF files/);
  assert.match(rendered, /name: applescript/);
  assert.match(rendered, /mac:com.example.Editor/);
  assert.match(rendered, /Component: Contents\/Apps\/Helper.app/);
  assert.match(rendered, /No suites declared directly/);
  assert.match(rendered, /Published description/);
  assert.match(rendered, /CocoaStandard.sdef/);
  assert.ok(rendered.indexOf(nested.relative_path) < rendered.indexOf(source().relative_path));
  assert.doesNotMatch(rendered, /curl|osascript|Selected commands|dictionary.sdef/);
  const listing = (await listedCapabilities())!;
  assert.match(listing.find((c: any) => c.type === 'applescript').header, /name: applescript/);
  assert.equal(listing.find((c: any) => c.type === 'applescript').sources, undefined);
  assert.equal(listing.find((c: any) => c.type === 'agents_md').text, undefined);
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.deepEqual(JSON.parse(db.prepare("SELECT content_json FROM artifacts WHERE type='applescript'").get()!.content_json as string), payload);
  assert.equal((await send([raw([nested, source()])], 'PUT')).statusCode, 200);
  assert.equal(readFileSync(join(apple.path, 'SKILL.md'), 'utf8'), rendered);
});

test('ordinary replacement/omission/private-public and restart contracts hold for native types', async t => {
  const { home, app, send, detail, listed } = fixture(t);
  assert.equal((await send([guidance(), raw(), skill('authored')])).statusCode, 200);
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  insert.run(id, 'agents_md', 'agents.md', 1, JSON.stringify('Personal guidance'));
  insert.run(id, 'applescript', 'applescript', 1, JSON.stringify({ ...raw(), application_name: 'Personal' })); db.close();
  for (const method of ['POST', 'PUT'] as const) {
    assert.equal((await send([guidance(method), raw([{ ...source(), suites: [{ name: method }] }])], method)).statusCode, 200);
    assert.equal((await detail()).capabilities.filter((c: any) => c.type === 'applescript').length, 2);
    assert.ok((await detail()).capabilities.some((c: any) => c.text === 'Personal guidance' && c.path.includes('/personal/')));
  }
  const before = await detail();
  // Reactivation moves the activity timestamp; saved artifacts must be identical.
  const sameArtifacts = (actual: Record<string, unknown>) => assert.deepEqual({ ...actual, last_activated_at: 0 }, { ...before, last_activated_at: 0 });
  await send(); await send([]);
  sameArtifacts(await detail());
  await app.close();
  const restart = buildApp({ home, port: 27665, logLevel: 'silent' }); t.after(() => restart.close());
  // Presence comes from the persisted activation time, so a restart inside the window keeps it.
  assert.deepEqual(((await restart.inject('/rook/environments')).json() as { environment_id: string }[]).map(row => row.environment_id), [id]);
  sameArtifacts((await restart.inject(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json());
  assert.equal((await restart.inject({ method: 'PUT', url: '/rook/environments/activate', payload: { environment_id: id } })).statusCode, 200);
});

test('strict native validation, UTF-8 bounds, references and body limit fail atomically', async t => {
  const { home, send } = fixture(t);
  const invalid: object[] = [
    { type: 'agents_md' }, { ...guidance(), files: {} }, guidance('\ud800'), guidance('x'.repeat(262145)),
    { type: 'applescript' }, { ...raw(), text: '<dictionary/>' }, { ...raw(), application_name: '' },
    { ...raw(), application_name: 'x'.repeat(1025) }, raw(Array.from({ length: 101 }, () => source())),
    raw([source(), source()]), raw([{ ...source(), path: '../secret.sdef' }]),
    raw([{ ...source(), path: '/Applications/../secret.sdef' }]), raw([{ ...source(), path: '/x\n```\n.sdef' }]),
    raw([{ ...source(), relative_path: '../secret.sdef' }]), raw([{ ...source(), component: '../other.app' }]),
    raw([{ ...source(), suites: [{ name: '' }] }]), raw([{ ...source(), suites: [{ name: 'x', description: 'x'.repeat(16385) }] }]),
    raw([{ ...source(), suites: Array.from({ length: 257 }, () => ({ name: 's' })) }]),
    raw([{ ...source(), includes: Array(65).fill('x') }]), raw([{ ...source(), includes: ['\ud800'] }]),
    raw([{ ...source(), commands: [] } as any]), raw([{ ...source(), suites: [{ name: 's', commands: [] } as any] }]),
  ];
  for (const capability of invalid) {
    assert.throws(() => activation({ environment_id: id, capabilities: [capability] }));
    assert.equal((await send([guidance('must not save'), capability])).statusCode, 400);
  }
  assert.equal((await send([raw(), raw()])).statusCode, 400);
  assert.equal((await send([guidance('x'.repeat(1024 * 1024))])).statusCode, 413);
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.equal(db.prepare('SELECT count(*) n FROM environments').get()!.n, 0);
  assert.equal((await send([guidance('雪'.repeat(87381))])).statusCode, 200);
});

test('detail returns raw .sdef contents read at request time; unsafe or unavailable files are omitted', async t => {
  const { home, send, detail, listedCapabilities } = fixture(t);
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'rook-sdef-'))); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\r\n<dictionary title="Editor">\n\t<suite name="Editor Suite" description="caf\u00e9 &amp; <b>raw</b>"/>\n</dictionary>\n';
  writeFileSync(join(dir, 'Good.sdef'), xml);
  writeFileSync(join(dir, 'Big.sdef'), Buffer.alloc(4 * 1024 * 1024 + 1, 'a'));
  writeFileSync(join(dir, 'Bad.sdef'), Buffer.from([0x3c, 0xff, 0xfe, 0x3e]));
  writeFileSync(join(dir, 'Target.sdef'), xml);
  symlinkSync(join(dir, 'Target.sdef'), join(dir, 'Link.sdef'));
  const entry = (name: string) => ({ ...source(join(dir, name)), relative_path: name, component: 'Editor.app' });
  const names = ['Good.sdef', 'Big.sdef', 'Bad.sdef', 'Link.sdef', 'Missing.sdef'];
  assert.equal((await send([raw(names.map(entry))])).statusCode, 200);
  const apple = (await detail()).capabilities.find((c: any) => c.type === 'applescript');
  const byName = Object.fromEntries(apple.sources.map((s: any) => [s.relative_path, s]));
  assert.equal(byName['Good.sdef'].contents, xml);
  for (const name of names.slice(1)) assert.equal(byName[name].contents, undefined, name);
  assert.equal(byName['Good.sdef'].path, join(dir, 'Good.sdef'));
  // Contents are read on demand: never stored in SQLite, never in the list.
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.doesNotMatch(String(db.prepare("SELECT content_json FROM artifacts WHERE type='applescript'").get()!.content_json), /dictionary title|<b>raw<|contents/);
  assert.equal((await listedCapabilities())!.find((c: any) => c.type === 'applescript').sources, undefined);
  writeFileSync(join(dir, 'Good.sdef'), '<dictionary/>');
  assert.equal((await detail()).capabilities.find((c: any) => c.type === 'applescript').sources[0].contents, '<dictionary/>');
});

test('source metadata cannot inject Markdown, fences, HTML or generated frontmatter', async t => {
  const { send, detail } = fixture(t);
  const dangerous = '<img>\n# injected *bold* [link](https://evil) `code`';
  assert.equal((await send([{ ...raw([{ ...source('/Applications/`[x]<x>.sdef'), relative_path: '`[x]<x>.sdef', component: 'Contents/Apps/[x].app', suites: [{ name: dangerous, description: dangerous }], includes: [dangerous] }]), application_name: dangerous }])).statusCode, 200);
  const apple = (await detail()).capabilities[0];
  const text = readFileSync(join(apple.path, 'SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /<img>|\n# injected|\[link\]\(https/);
  assert.match(text, /&lt;img&gt;/);
  assert.match(text, /not.*running/);
  assert.match(text, /Automation/);
  assert.match(text, /## Foreground and focus/);
  assert.match(text, /tell application "Finder"/);
  assert.match(text, /frontmost to true/);
});

test('empty index hides/removes generated capability; omission retains unavailable source references', async t => {
  const { send, detail, listedCapabilities } = fixture(t);
  await send([raw()]);
  const path = (await detail()).capabilities[0].path;
  await send();
  assert.ok(existsSync(join(path, 'SKILL.md')));
  assert.equal((await send([raw([])], 'PUT')).statusCode, 200);
  assert.deepEqual((await detail()).capabilities, []);
  assert.deepEqual(await listedCapabilities(), []);
  assert.ok(!existsSync(path));
});

test('generated-name collisions reject before writes across incoming and retained artifacts', async t => {
  const { send, detail } = fixture(t);
  assert.equal((await send([raw(), skill('applescript')])).statusCode, 400);
  assert.equal((await send([skill('applescript')])).statusCode, 200);
  const before = await detail();
  assert.equal((await send([raw()])).statusCode, 400);
  assert.deepEqual(await detail(), before);
  assert.equal((await send([raw([])])).statusCode, 400);
  assert.deepEqual(await detail(), before);
});

test('native materialization refuses symlinks without touching referenced sources; logs are content-free', async t => {
  const { home, app, send, detail } = fixture(t, 'info');
  const secret = 'MAC-private-capability-marker';
  assert.equal((await send([guidance(secret), { ...raw(), application_name: secret }])).statusCode, 200);
  const apple = (await detail()).capabilities.find((c: any) => c.type === 'applescript');
  const old = readFileSync(join(apple.path, 'SKILL.md'), 'utf8');
  const outside = mkdtempSync(join(tmpdir(), 'rook-native-outside-')); t.after(() => rmSync(outside, { recursive: true, force: true }));
  symlinkSync(outside, join(apple.path, 'link'));
  assert.equal((await send([{ ...raw(), application_name: secret + '-changed' }])).statusCode, 500);
  assert.equal(readFileSync(join(apple.path, 'SKILL.md'), 'utf8'), old);
  assert.deepEqual(readdirSync(outside), []);
  rmSync(join(apple.path, 'link'));
  assert.equal((await send()).statusCode, 200);
  const agents = (await detail()).capabilities.find((c: any) => c.type === 'agents_md');
  rmSync(agents.path); symlinkSync(outside, agents.path);
  assert.equal((await send([guidance(secret)])).statusCode, 500);
  assert.equal((await send([{ ...raw(), application_name: '\ud800' + secret }])).statusCode, 400);
  await app.close();
  const logs = readdirSync(join(home, 'logs')).filter(n => n.endsWith('.log')).map(n => readFileSync(join(home, 'logs', n), 'utf8')).join('\n');
  assert.ok(!logs.includes(secret));
  assert.ok(logs.includes('files.materialize'));
});

test('native aggregate limits, path lengths and field limits reject without partial writes', async t => {
  const { send } = fixture(t);
  const oversized = raw(Array.from({ length: 33 }, (_, i) => ({ ...source(`/Applications/Editor.app/Contents/Resources/${i}.sdef`), relative_path: `Contents/Resources/${i}.sdef`, suites: [{ name: 'suite', description: 'x'.repeat(16384) }] })));
  const invalid = [oversized,
    raw([{ ...source(), path: '/' + 'a'.repeat(4097) + '.sdef' }]),
    raw([{ ...source(), suites: [{ name: 'x'.repeat(1025) }] }]),
    raw([{ ...source(), includes: ['x'.repeat(4097)] }]),
    raw([{ ...source(), suites: [{ name: 's', description: '\ud800' }] }]),
    raw([{ ...source(), relative_path: '/Contents/Resources/Editor.sdef' }]),
    raw([{ ...source(), relative_path: 'Contents/Resources/Other.sdef' }]),
    raw([{ ...source(), path: '/Applications/Editor.app/Contents/Resources/Editor.xml' }]),
    guidance('embedded\0binary'),
  ];
  for (const item of invalid) assert.equal((await send([guidance('never saved'), item])).statusCode, 400);
  assert.equal((await send([{ ...raw(), application_name: '雪'.repeat(342) }])).statusCode, 400);
  // Source pointers are not materialized paths and may legitimately exceed 1024 bytes.
  const longRelative = Array(8).fill('a'.repeat(200)).join('/') + '/x.sdef';
  assert.equal((await send([raw([{ ...source('/Applications/Editor.app/' + longRelative), relative_path: longRelative }])])).statusCode, 200);
});

test('collision protection works in reverse while personal authored skills remain separate', async t => {
  const { home, send, detail } = fixture(t);
  assert.equal((await send([raw()])).statusCode, 200);
  const before = await detail();
  assert.equal((await send([skill('applescript')], 'PUT')).statusCode, 400);
  assert.deepEqual(await detail(), before);
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  // Personal artifacts occupy a distinct path and do not collide with public ones.
  db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)').run(id, 'skill', 'applescript', 1, JSON.stringify(skill('applescript').files));
  assert.equal((await send()).statusCode, 200);
  assert.equal((await detail()).capabilities.filter((c: any) => c.name === 'applescript').length, 2);
});


test('new native artifact materialization rejects overlong destination paths', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'rook-native-long-home-')));
  const home = join(root, ...Array(4).fill('a'.repeat(180)));
  mkdirSync(home, { recursive: true });
  t.after(() => { removeTestHome(home); rmSync(root, { recursive: true, force: true }); });
  const files = new MaterializedFiles(home, 'http://127.0.0.1:17665');
  for (const capability of [guidance(), raw()]) {
    const { id, artifacts } = activation({ environment_id: 'mac:' + 'a'.repeat(245), capabilities: [capability] });
    assert.throws(() => files.validate(id, artifacts), /Materialized path is too long/);
  }
});
