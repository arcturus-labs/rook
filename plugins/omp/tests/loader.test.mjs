import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';

test('installed OMP 18.10.4 RPC loader discovers sibling skill without startup requests', { timeout: 30000 }, async t => {
 const root = mkdtempSync(join(tmpdir(), 'rook omp loader '));
 t.after(() => rmSync(root, { recursive: true, force: true }));
 const cwd = join(root, 'unrelated cwd'); mkdirSync(cwd);
 writeFileSync(join(cwd, '.env'), 'ROOK_PORT=17999\n');
 mkdirSync(join(cwd, '.omp/skills/other'), { recursive: true });
 writeFileSync(join(cwd, '.omp/skills/other/SKILL.md'), '---\nname: other\ndescription: Preserve unrelated skill\n---\nOther skill body.\n');
 let requests = 0;
 const server = createServer((req, res) => { requests++; res.end('{}'); });
 await new Promise(r => server.listen(0, '127.0.0.1', r));
 t.after(() => server.close());
 const port = String(server.address().port);
 const extension = join(root, 'extension path with spaces');
 symlinkSync(resolve('plugins/omp'), extension, 'dir');
 const child = spawn('omp', ['--cwd', cwd, '--mode', 'rpc', '--no-session', '--no-extensions', '-e', extension, '--no-lsp', '--no-pty', '--no-title', '--tools=read,bash'], { env: { ...process.env, PI_CONFIG_DIR: join(root, 'config'), ROOK_HOME: join(root, 'relative home'), ROOK_PORT: port }, stdio: ['pipe','pipe','pipe'] });
 t.after(() => child.kill('SIGTERM'));
 let errors = ''; child.stderr.on('data', d => errors += d);
 const state = await new Promise((resolve, reject) => {
  child.on('error', reject); child.on('exit', code => reject(Error(`OMP exited ${code}: ${errors}`)));
  createInterface({ input: child.stdout }).on('line', line => {
   const event = JSON.parse(line);
   if (event.type === 'response' && event.id === 'state') resolve(event);
  });
  child.stdin.write(JSON.stringify({ type: 'get_state', id: 'state' })+'\n');
 });
 assert.equal(state.success, true);
 const serialized = JSON.stringify(state.data);
 assert.match(serialized, /rook/);
 assert.match(serialized, /Find the environments/);
 assert.match(serialized, /Preserve unrelated skill/);
 assert.equal(requests, 0);
 assert.doesNotMatch(serialized, /Do not `ls`\/`find`/); // Full skill remains on demand.
 assert.doesNotMatch(errors, /Failed to load extension/);
});
