import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
test('installed Codex marketplace/add and native prompt loader discover the contained skill', () => {
 const temp = mkdtempSync(join(tmpdir(), 'rook codex host '));
 try {
  const market = join(temp, 'market');
  execFileSync('node', [resolve(import.meta.dirname, '../build.mjs'), market]);
  const home = join(temp, 'codex'); mkdirSync(home);
  const options = { env: { ...process.env, CODEX_HOME: home, ROOK_HOME: join(temp, 'rook'), ROOK_PORT: '17931' }, cwd: temp, encoding: 'utf8' };
  const run = args => execFileSync('codex', args, options);
  assert.match(run(['--version']), /codex-cli/);
  const added = JSON.parse(run(['plugin', 'marketplace', 'add', market, '--json']));
  assert.equal(added.marketplaceName, 'rook-local');
  const installed = JSON.parse(run(['plugin', 'add', 'rook@rook-local', '--json']));
  assert.equal(installed.version, '0.1.0');
  const prompt = JSON.parse(run(['debug', 'prompt-input', 'test']));
  const serialized = JSON.stringify(prompt);
  assert.match(serialized, /rook:rook: Find the environments/);
  assert.match(serialized, /rook\/0\.1\.0\/skills\/rook\/SKILL\.md/);
  assert.equal((serialized.match(/rook:rook: Find the environments/g) ?? []).length, 1);
 } finally { rmSync(temp, { recursive: true, force: true }); }
});
