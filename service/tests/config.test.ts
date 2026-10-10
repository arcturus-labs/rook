import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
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
  assert.deepEqual(configuration({ ROOK_HOME: home }, root), { home, port: 17341, logLevel: 'warn' });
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
