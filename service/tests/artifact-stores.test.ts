import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ArtifactStores, maxInjectableScriptBytes } from '../services/artifact/stores.js';

interface Warning { reason?: string; store?: string; artifact?: string; operation?: string }
function recorder() {
  const warnings: Warning[] = [];
  return { warnings, log: { warn: (fields: Warning) => { warnings.push(fields); } } as never };
}
function store(root: string, name: string, artifacts: unknown[]) {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'index.json'), JSON.stringify({ name, artifacts }));
}
function packaged(root: string, directory: string, script: string) {
  mkdirSync(join(root, directory), { recursive: true });
  writeFileSync(join(root, directory, 'tools.js'), script);
}
function temporary(t: { after(fn: () => void): void }) {
  const path = mkdtempSync(join(tmpdir(), 'rook-stores-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

test('a matching webmcp entry is returned with its script text and hash, read fresh every call', t => {
  const root = temporary(t);
  store(root, 'demo-artifact-store', [{ name: 'chimera', type: 'webmcp', match: ['web:chimera.test', 'web:chimera.test/**'], path: 'chimera' }]);
  packaged(root, 'chimera', 'first');
  const stores = new ArtifactStores([root]);
  const { warnings, log } = recorder();
  assert.deepEqual(stores.injections('web:chimera.test/deep/path', log), [{
    name: 'chimera', store: 'demo-artifact-store', type: 'webmcp',
    hash: createHash('sha256').update('first').digest('hex'), script: 'first',
  }]);
  assert.deepEqual(stores.injections('web:other.test', log), []);
  // Editing the package takes effect without restarting or reactivating.
  packaged(root, 'chimera', 'second');
  assert.equal(stores.injections('web:chimera.test', log)[0]!.script, 'second');
  assert.deepEqual(warnings, []);
});

test('several packages and several stores each match independently', t => {
  const first = temporary(t), second = temporary(t);
  store(first, 'first-store', [
    { name: 'alpha', type: 'webmcp', match: ['web:site.test/**'], path: 'alpha' },
    { name: 'beta', type: 'webmcp', match: ['web:site.test/beta'], path: 'nested/beta' },
  ]);
  packaged(first, 'alpha', 'alpha script');
  packaged(first, 'nested/beta', 'beta script');
  store(second, 'second-store', [{ name: 'gamma', type: 'webmcp', match: ['web:site.test/**'], path: 'gamma' }]);
  packaged(second, 'gamma', 'gamma script');
  const { warnings, log } = recorder();
  const found = new ArtifactStores([first, second]).injections('web:site.test/beta', log);
  assert.deepEqual(found.map(injection => [injection.store, injection.name, injection.script]),
    [['first-store', 'alpha', 'alpha script'], ['first-store', 'beta', 'beta script'], ['second-store', 'gamma', 'gamma script']]);
  assert.deepEqual(warnings, []);
});

test('a missing store is skipped silently', t => {
  const root = temporary(t);
  const { warnings, log } = recorder();
  assert.deepEqual(new ArtifactStores([join(root, 'absent'), join(root, 'also-absent')]).injections('web:site.test', log), []);
  assert.deepEqual(warnings, []);
});

test('a malformed index warns once and leaves other stores working', t => {
  const broken = temporary(t), working = temporary(t);
  writeFileSync(join(broken, 'index.json'), '{not json');
  store(working, 'working-store', [{ name: 'alpha', type: 'webmcp', match: ['web:site.test'], path: 'alpha' }]);
  packaged(working, 'alpha', 'alpha script');
  const { warnings, log } = recorder();
  assert.deepEqual(new ArtifactStores([broken, working]).injections('web:site.test', log).map(i => i.name), ['alpha']);
  assert.deepEqual(warnings.map(warning => warning.reason), ['invalid_index']);
  // A structurally wrong index (no name, artifacts not a list) is also one warning.
  for (const content of ['[]', '{"artifacts":[]}', '{"name":"s","artifacts":{}}', 'null']) {
    writeFileSync(join(broken, 'index.json'), content);
    const second = recorder();
    assert.deepEqual(new ArtifactStores([broken]).injections('web:site.test', second.log), []);
    assert.deepEqual(second.warnings.map(warning => warning.reason), ['invalid_index'], content);
  }
});

test('invalid entries, unknown types and unusable scripts are skipped with one warning each', t => {
  const root = temporary(t);
  store(root, 'demo', [
    { name: 'no-match-list', type: 'webmcp', match: [], path: 'a' },
    { name: 'bad-pattern', type: 'webmcp', match: ['web:site.test//x'], path: 'a' },
    { name: 'escaping-path', type: 'webmcp', match: ['web:site.test'], path: '../outside' },
    { name: 'skill-later', type: 'skill', match: ['web:site.test'], path: 'a' },
    { name: 'absent-script', type: 'webmcp', match: ['web:site.test'], path: 'missing' },
    { name: 'empty-script', type: 'webmcp', match: ['web:site.test'], path: 'empty' },
    { name: 'huge-script', type: 'webmcp', match: ['web:site.test'], path: 'huge' },
    { name: 'good', type: 'webmcp', match: ['web:site.test'], path: 'good' },
  ]);
  packaged(root, 'empty', '   \n');
  packaged(root, 'huge', 'x'.repeat(maxInjectableScriptBytes + 1));
  packaged(root, 'good', 'good script');
  const { warnings, log } = recorder();
  assert.deepEqual(new ArtifactStores([root]).injections('web:site.test', log).map(injection => injection.name), ['good']);
  assert.deepEqual(warnings.map(warning => warning.reason),
    ['invalid_entry', 'invalid_entry', 'invalid_entry', 'unknown_type', 'missing_script', 'invalid_script', 'oversized_script']);
  assert.deepEqual([...new Set(warnings.map(warning => warning.store))], ['demo']);
  assert.deepEqual(warnings.map(warning => warning.artifact),
    [undefined, undefined, undefined, 'skill-later', 'absent-script', 'empty-script', 'huge-script']);
});

test('store diagnostics never contain script text or store paths', t => {
  const root = temporary(t);
  store(root, 'demo', [{ name: 'secret-marker-entry', type: 'skill', match: ['web:site.test'], path: 'a' }]);
  packaged(root, 'a', 'SECRET_MARKER_SCRIPT');
  const { warnings, log } = recorder();
  new ArtifactStores([root]).injections('web:site.test', log);
  const text = JSON.stringify(warnings);
  assert.equal(text.includes('SECRET_MARKER_SCRIPT'), false);
  assert.equal(text.includes(root), false);
});

test('the shipped demo store binds the Chimera package to the site and everything under it', () => {
  const demo = join(import.meta.dirname, '../../demo-artifact-store');
  const { warnings, log } = recorder();
  const stores = new ArtifactStores([demo]);
  for (const id of ['web:chimera-vocal-synth.vercel.app', 'web:chimera-vocal-synth.vercel.app/deep/path']) {
    const [injection, ...rest] = stores.injections(id, log);
    assert.equal(rest.length, 0);
    assert.deepEqual([injection!.name, injection!.store, injection!.type], ['chimera-vocal-synth', 'demo-artifact-store', 'webmcp']);
    // Package contract: an async function body over `signal`, prefixed names, MIT notice kept.
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    assert.doesNotThrow(() => new AsyncFunction('signal', injection!.script));
    assert.match(injection!.script, /MIT License/);
    const names = [...injection!.script.matchAll(/\{name:'([a-z_]+)',description/g)].map(match => match[1]);
    assert.equal(names.length, 6);
    assert.ok(names.every(name => name!.startsWith('chimera_')));
  }
  assert.deepEqual(stores.injections('web:chimera-vocal-synth.vercel.app.evil.test', log), []);
  assert.deepEqual(stores.injections('web:example.org', log), []);
  assert.deepEqual(warnings, []);
});

test('the demo store binds the example.com package to the site and everything under it', () => {
  const { warnings, log } = recorder();
  const stores = new ArtifactStores([join(import.meta.dirname, '../../demo-artifact-store')]);
  for (const id of ['web:example.com', 'web:example.com/a/b']) {
    const [injection, ...rest] = stores.injections(id, log);
    assert.equal(rest.length, 0);
    assert.deepEqual([injection!.name, injection!.type], ['example-com', 'webmcp']);
    assert.doesNotThrow(() => new (Object.getPrototypeOf(async function () {}).constructor)('signal', injection!.script));
    assert.deepEqual([...injection!.script.matchAll(/name: '([a-z_]+)'/g)].map(match => match[1]), ['example_get_text', 'example_set_text']);
  }
  assert.deepEqual(stores.injections('web:notexample.com', log), []);
  assert.deepEqual(warnings, []);
});
