import { restoreTestHomeListing } from './cleanup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { projectRoot } from '../config.js';
const exec = promisify(execFile);
async function freePort() {
  const server = createServer(); await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>(r => server.close(() => r())); return port;
}
test('stub site lifecycle serves the demo site, is repeat-safe, and refuses production homes and ports', { timeout: 120000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-stub-'));
  const productionHome = join(root, 'user');
  mkdirSync(productionHome);
  const home = join(root, 'home');
  const port = await freePort();
  const servicePort = await freePort();
  const run = (args: string[], env: Record<string, string> = {}) => exec(join(projectRoot, 'scripts/stub-site.sh'), args, {
    env: { ...process.env, HOME: productionHome, ROOK_HOME: home, ROOK_PORT: String(servicePort), STUB_SITE_PORT: String(port), ...env }, timeout: 60000 });
  t.after(async () => { await run(['stop']).catch(() => {}); restoreTestHomeListing(home); rmSync(root, { recursive: true, force: true }); });
  await assert.rejects(run(['start'], { STUB_SITE_PORT: '7665' }), /port/i);
  await assert.rejects(run(['start'], { STUB_SITE_PORT: String(servicePort) }), /port/i);
  await assert.rejects(run(['start'], { STUB_SITE_PORT: '' }), /STUB_SITE_PORT/);
  await assert.rejects(run(['start'], { ROOK_HOME: join(productionHome, '.rook') }), /production/i);
  assert.equal(existsSync(join(productionHome, '.rook/run')), false);
  await run(['start']);
  const base = `http://127.0.0.1:${port}`;
  const index = await (await fetch(`${base}/.well-known/agent-skills/index.json`)).json() as { skills: { name: string; type: string }[] };
  assert.ok(index.skills.some(skill => skill.name === 'tar-skill' && skill.type === 'archive'));
  assert.equal((await fetch(`${base}/.well-known/agent-skills/tar-skill.tar.gz`)).headers.get('content-type'), 'application/gzip');
  assert.match((await run(['start'])).stdout, /Already running/);
  await run(['stop']);
  await assert.rejects(fetch(base, { signal: AbortSignal.timeout(1500) }));
  assert.match((await run(['stop'])).stdout, /not running/);
});
