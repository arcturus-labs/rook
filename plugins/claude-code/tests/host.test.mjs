import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

test('installed Claude validates native defaults without duplicate manifest registration', () => {
 const temp = mkdtempSync(join(tmpdir(), 'rook claude host '));
 try {
  const plugin = join(temp, 'plugin with spaces');
  execFileSync('node', [resolve(import.meta.dirname, '../build.mjs'), plugin]);
  const report = JSON.parse(execFileSync('claude', ['plugin', 'validate', '--strict', '--json', plugin], { cwd: temp, encoding: 'utf8' }));
  assert.equal(report.success, true);
  const manifest = JSON.parse(readFileSync(join(plugin, '.claude-plugin/plugin.json')));
  assert.equal(manifest.hooks, undefined);
  assert.equal(manifest.skills, undefined);
  const hooks = JSON.parse(readFileSync(join(plugin, 'hooks/hooks.json')));
  assert.equal(hooks.hooks.SessionStart.length, 1);
  assert.equal(hooks.hooks.SessionStart[0].hooks.length, 1);
  const command = hooks.hooks.SessionStart[0].hooks[0].command;
  for (let i = 0; i < 2; i++) {
   const output = execFileSync('/bin/sh', ['-c', command], { cwd: temp, env: { ...process.env, CLAUDE_PLUGIN_ROOT: plugin, ROOK_HOME: join(temp, 'home'), ROOK_PORT: '17971' }, encoding: 'utf8' });
   assert.match(JSON.parse(output).hookSpecificOutput.additionalContext, /^Rook environment service base URL: http:\/\/127.0.0.1:17971\n/);
   assert.equal(output.trim().split('\n').length, 1);
  }
 } finally { rmSync(temp, { recursive: true, force: true }); }
});
