import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
test('contained package uses canonical sources and bounded lifecycle guidance from unrelated spaced cwd', () => {
 const temp = mkdtempSync(join(tmpdir(), 'rook codex '));
 try {
  execFileSync('node', [join(root, 'plugins/codex/build.mjs'), join(temp, 'market')]);
  const plugin = join(temp, 'market/plugin');
  assert.equal(readFileSync(join(plugin, 'skills/rook/SKILL.md'), 'utf8'), readFileSync(join(root, 'plugins/skills/rook/SKILL.md'), 'utf8'));
  execFileSync('node', [join(root, 'plugins/codex/build.mjs'), join(temp, 'second')]);
  assert.equal(readFileSync(join(plugin, 'scripts/config.mjs'), 'utf8'), readFileSync(join(temp, 'second/plugin/scripts/config.mjs'), 'utf8'));
  const instructions = readFileSync(join(root, 'plugins/rook-instructions.md'), 'utf8');
  assert.equal(readFileSync(join(plugin, 'instructions.md'), 'utf8'), instructions);
  const hooks = JSON.parse(readFileSync(join(plugin, 'hooks/hooks.json')));
  assert.deepEqual(Object.keys(hooks.hooks), ['SessionStart']);
  assert.equal(hooks.hooks.SessionStart[0].matcher, 'startup|resume|clear|compact|fork');
  const home = join(temp, 'home'); mkdirSync(join(home, 'config'), { recursive: true });
  writeFileSync(join(home, 'config/settings.yml'), 'ROOK_PORT: 17931\n');
  writeFileSync(join(temp, '.env'), 'ROOK_PORT=17999\n');
  const guard = join(temp, 'no-network.cjs');
  writeFileSync(guard, `for (const name of ['node:http','node:https']) { const mod = require(name); mod.request = mod.get = () => { throw new Error('Networking forbidden'); }; } require('node:net').connect = require('node:net').createConnection = () => { throw new Error('Networking forbidden'); }; global.fetch = () => { throw new Error('Networking forbidden'); };`);
  for (const source of ['startup', 'resume', 'clear', 'compact', 'fork']) {
   const result = spawnSync('node', ['--require', guard, join(plugin, 'scripts/session-start.mjs')], { cwd: temp, env: { ...process.env, ROOK_HOME: home, ROOK_PORT: '17932' }, input: JSON.stringify({ source }), encoding: 'utf8' });
   assert.equal(result.status, 0, result.stderr);
   const context = JSON.parse(result.stdout).hookSpecificOutput.additionalContext;
   assert.equal(context, `Rook environment service base URL: http://127.0.0.1:17932\n\n${instructions}`);
  }
  const bad = spawnSync('node', [join(plugin, 'scripts/session-start.mjs')], { env: { ...process.env, ROOK_HOME: home, ROOK_PORT: 'private-invalid-value' }, encoding: 'utf8' });
  assert.notEqual(bad.status, 0); assert.equal(bad.stdout, ''); assert.match(bad.stderr, /Rook configuration unavailable/); assert.ok(!bad.stderr.includes('private-invalid-value'));
 } finally { rmSync(temp, { recursive: true, force: true }); }
});
