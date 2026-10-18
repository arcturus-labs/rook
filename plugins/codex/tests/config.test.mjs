import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { configuration as canonical } from '../../../service/config.ts';
test('bundled canonical configuration retains precedence and strict validation', async () => {
 const temp = mkdtempSync(join(tmpdir(), 'rook-codex-config-'));
 try {
  execFileSync('node', [resolve(import.meta.dirname, '../build.mjs'), join(temp, 'package')]);
  const { configuration } = await import(pathToFileURL(join(temp, 'package/plugin/scripts/config.mjs')));
  const home = join(temp, 'home'); mkdirSync(join(home, 'config'), { recursive: true });
  const settings = join(home, 'config/settings.yml');
  writeFileSync(settings, 'ROOK_PORT: 17951\nLOG_LEVEL: silent\n');
  writeFileSync(join(temp, '.env'), `ROOK_HOME=${home}\nROOK_PORT=17952\n`);
  for (const env of [{}, { ROOK_PORT: '17953' }, { ROOK_HOME: home, ROOK_PORT: '17954', LOG_LEVEL: 'debug' }]) assert.deepEqual(configuration(env, temp), canonical(env, temp));
  assert.equal(configuration({}, temp).port, 17952);
  assert.equal(configuration({ ROOK_PORT: '17953' }, temp).port, 17953);
  writeFileSync(join(temp, '.env'), `ROOK_HOME=${home}\n`);
  assert.equal(configuration({}, temp).port, 17951);
  for (const yaml of ['ROOK_PORT: 0', 'LOG_LEVEL: private-invalid', 'UNKNOWN: secret', 'ENVIRONMENT_GC_RUN_PERIOD_SECONDS: 60', 'ENVIRONMENT_ACTIVATION_TTL_SECONDS: 0', 'ENVIRONMENT_ACTIVATION_TTL_SECONDS: 2147484', '[broken']) {
   writeFileSync(settings, yaml);
   assert.throws(() => configuration({}, temp)); assert.throws(() => canonical({}, temp));
  }
 } finally { rmSync(temp, { recursive: true, force: true }); }
});
