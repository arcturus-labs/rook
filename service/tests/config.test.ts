import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configuration } from '../config.js';

test('configuration defaults and env > root dotenv > YAML precedence', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-config-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  mkdirSync(join(home, 'config'), { recursive: true });
  assert.equal(configuration({ ROOK_HOME: home }, root).port, 7665);
  writeFileSync(join(home, 'config/settings.yml'), 'ROOK_PORT: 17341\nLOG_LEVEL: warn\n');
  assert.deepEqual(configuration({ ROOK_HOME: home }, root), { home, port: 17341, logLevel: 'warn', environmentActivationTtlSeconds: 1800,
    artifactStores: [join(root, 'demo-artifact-store'), join(home, 'artifact-store')] });
  writeFileSync(join(root, '.env'), `ROOK_HOME=${home}\nROOK_PORT=17342\nLOG_LEVEL=error\n`);
  assert.equal(configuration({}, root).port, 17342);
  assert.equal(configuration({ ROOK_PORT: '17343' }, root).port, 17343);
  assert.equal(configuration({ LOG_LEVEL: 'debug' }, root).logLevel, 'debug');
  assert.throws(() => configuration({ ROOK_PORT: '0' }, root), /Invalid ROOK_PORT/);
  assert.throws(() => configuration({ LOG_LEVEL: 'secret' }, root), /Invalid LOG_LEVEL/);
  writeFileSync(join(home, 'config/settings.yml'), 'ROOK_PORT: [\n');
  assert.throws(() => configuration({}, root), /Invalid settings.yml/);
  writeFileSync(join(home, 'config/settings.yml'), 'ROOK_ROOT: secret\n');
  assert.throws(() => configuration({}, root), /Invalid settings.yml/);
});

import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { resolveHome } from '../config.js';

test('plugin-shared configuration preserves home semantics and rejects invalid effective values', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-plugin-config-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  mkdirSync(join(home, 'config'), { recursive: true });
  const settings = join(home, 'config/settings.yml');
  assert.equal(resolveHome(), join(homedir(), '.rook'));
  assert.equal(resolveHome('~'), homedir());
  assert.equal(resolveHome('~/rook-test'), join(homedir(), 'rook-test'));
  assert.equal(resolveHome('relative-home'), resolve('relative-home'));
  for (const value of ['', '~another/home']) assert.throws(() => resolveHome(value), /Invalid ROOK_HOME/);
  for (const value of ['', '0', '-1', '65536', '1.5', 'NaN']) assert.throws(() => configuration({ ROOK_HOME: home, ROOK_PORT: value }, root), /Invalid ROOK_PORT/);
  for (const value of ['true', '[]', '{}']) {
    writeFileSync(settings, `ROOK_PORT: ${value}\n`);
    assert.throws(() => configuration({ ROOK_HOME: home }, root), /Invalid ROOK_PORT/);
  }
  for (const text of ['[]', 'secret', 'ROOK_HOME: secret', 'LOG_LEVEL: [info]']) {
    writeFileSync(settings, text);
    assert.throws(() => configuration({ ROOK_HOME: home }, root), /Invalid settings.yml|Invalid LOG_LEVEL/);
  }
  writeFileSync(settings, 'ROOK_PORT: invalid\nLOG_LEVEL: invalid\n');
  assert.equal(configuration({ ROOK_HOME: home, ROOK_PORT: '17665', LOG_LEVEL: 'silent' }, root).port, 17665);
  // Home from actual env wins over dotenv; settings come only from that chosen home.
  writeFileSync(join(root, '.env'), `ROOK_HOME=${join(root, 'other')}\n`);
  writeFileSync(settings, 'ROOK_PORT: 17667\n');
  assert.equal(configuration({ ROOK_HOME: home }, root).port, 17667);
});

test('lifecycle settings create commented defaults, preserve files and validate precedence', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-settings-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const env = { ROOK_HOME: home, ROOK_PORT: '17665' };
  assert.equal(configuration(env, root).environmentActivationTtlSeconds, 1800);
  const path = join(home, 'config/settings.yml');
  const original = readFileSync(path, 'utf8');
  assert.match(original, /# ENVIRONMENT_ACTIVATION_TTL_SECONDS: 1800/);
  assert.doesNotMatch(original, /GC/);
  configuration(env, root);
  assert.equal(readFileSync(path, 'utf8'), original);
  const custom = '# custom\nENVIRONMENT_ACTIVATION_TTL_SECONDS: 5\n';
  writeFileSync(path, custom);
  assert.equal(configuration(env, root).environmentActivationTtlSeconds, 5);
  writeFileSync(join(root, '.env'), 'ENVIRONMENT_ACTIVATION_TTL_SECONDS=7\n');
  assert.equal(configuration(env, root).environmentActivationTtlSeconds, 7);
  assert.equal(configuration({ ...env, ENVIRONMENT_ACTIVATION_TTL_SECONDS: '9' }, root).environmentActivationTtlSeconds, 9);
  for (const value of ['0', '-1', '1.5', '', 'Infinity', 'secret', '2147483648']) assert.throws(() => configuration({ ...env, ENVIRONMENT_ACTIVATION_TTL_SECONDS: value }, root), /Invalid ENVIRONMENT_ACTIVATION_TTL_SECONDS/);
  assert.equal(configuration({ ...env, ENVIRONMENT_ACTIVATION_TTL_SECONDS: '2147483' }, root).environmentActivationTtlSeconds, 2147483);
  assert.equal(readFileSync(path, 'utf8'), custom);
  // The removed garbage-collection setting is now an unknown key, not a timing option.
  writeFileSync(path, 'ENVIRONMENT_GC_RUN_PERIOD_SECONDS: 60\n');
  assert.throws(() => configuration(env, root), /Invalid settings.yml/);
});

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
test('concurrent configuration readers exclusively create the same defaults', async t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-concurrent-settings-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const script = `import { configuration } from './config.ts'; configuration({ROOK_HOME: ${JSON.stringify(home)}, ROOK_PORT: '17665'}, ${JSON.stringify(root)});`;
  await Promise.all(Array.from({ length: 4 }, () => promisify(execFile)(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script])));
  const text = readFileSync(join(home, 'config/settings.yml'), 'utf8');
  assert.equal(text.split('# ROOK_PORT:').length, 2);
  assert.equal(configuration({ ROOK_HOME: home, ROOK_PORT: '17665' }, root).environmentActivationTtlSeconds, 1800);
});

test('ARTIFACT_STORES: list in YAML, comma string in env and dotenv, replacing the defaults', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-stores-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const settings = join(home, 'config/settings.yml');
  mkdirSync(join(home, 'config'), { recursive: true });
  writeFileSync(settings, 'ARTIFACT_STORES:\n  - /yaml/one\n  - ~/two\n  - file:///yaml/three\n');
  assert.deepEqual(configuration({ ROOK_HOME: home }, root).artifactStores, ['/yaml/one', join(homedir(), 'two'), '/yaml/three']);
  writeFileSync(join(root, '.env'), `ROOK_HOME=${home}\nARTIFACT_STORES=/dot/a, /dot/b\n`);
  assert.deepEqual(configuration({}, root).artifactStores, ['/dot/a', '/dot/b']);
  assert.deepEqual(configuration({ ARTIFACT_STORES: '/env/only' }, root).artifactStores, ['/env/only']);
  for (const bad of ['relative/path', 'http://example.com/store', 's3://bucket/store', 'file://host/x', '/ok,https://x']) {
    assert.throws(() => configuration({ ROOK_HOME: home, ARTIFACT_STORES: bad }, root), /Invalid ARTIFACT_STORES/, bad);
  }
  rmSync(join(root, '.env'));
  writeFileSync(settings, 'ARTIFACT_STORES: 5\n');
  assert.throws(() => configuration({ ROOK_HOME: home }, root), /Invalid ARTIFACT_STORES/);
});

test('settings template documents the artifact-store defaults', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-stores-template-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  configuration({ ROOK_HOME: join(root, 'home') }, root);
  assert.match(readFileSync(join(root, 'home/config/settings.yml'), 'utf8'), /# ARTIFACT_STORES:/);
});
