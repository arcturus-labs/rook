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
