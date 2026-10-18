import { restoreTestHomeListing } from './cleanup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdtempSync, rmSync, readFileSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { projectRoot } from '../config.js';
const exec = promisify(execFile);
async function port() {
  const server = createServer(); await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>(r => server.close(() => r())); return port;
}
test('managed lifecycle, repeat seed, isolation, stale records and production seed guards', { timeout: 180000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-scripts-'));
  const productionHome = join(root, 'user');
  mkdirSync(productionHome);
  const first = { home: join(root, 'first'), port: await port() };
  const second = { home: join(root, 'second'), port: await port() };
  const run = (script: string, instance = first, args: string[] = []) => exec(join(projectRoot, 'scripts', script), args, { env: { ...process.env, HOME: productionHome, ROOK_HOME: instance.home, ROOK_PORT: String(instance.port) }, timeout: 90000 });
  t.after(async () => { for (const i of [first, second]) { await run('run.sh', i, ['stop']).catch(() => {}); restoreTestHomeListing(i.home); } rmSync(root, { recursive: true, force: true }); });
  for (const instance of [{ home: join(productionHome, 'x/../.rook'), port: first.port }, { home: join(productionHome, '.ROOK'), port: first.port }, { home: first.home, port: 7665 }]) {
    await assert.rejects(run('seed.sh', instance), /production/i);
  }
  symlinkSync(productionHome, join(root, 'home-alias'));
  await assert.rejects(run('seed.sh', { home: join(root, 'home-alias/.rook'), port: first.port }), /production/i);
  assert.equal(existsSync(join(productionHome, '.rook/config/settings.yml')), true);
  assert.equal(existsSync(join(productionHome, '.ROOK/config/settings.yml')), true);
  assert.equal(existsSync(join(first.home, 'config/settings.yml')), true);
  await assert.rejects(run('seed.sh'), /managed/i);
  await run('run.sh');
  const recordPath = join(first.home, 'run/instance.json');
  const record = readFileSync(recordPath, 'utf8');
  await run('run.sh'); assert.equal(readFileSync(recordPath, 'utf8'), record);
  await run('seed.sh'); await run('seed.sh');
  const ids = async (port: number) => ((await (await fetch(`http://127.0.0.1:${port}/rook/environments`)).json()) as { environment_id: string }[]).map(row => row.environment_id);
  const list = () => ids(first.port);
  assert.deepEqual((await list()).sort(), ['mac:example-notes', 'web:docs.example.test', 'web:empty.example.test', 'web:skills.example.test']);
  await run('run.sh', second); await run('seed.sh', second);
  const secondRecord = readFileSync(join(second.home, 'run/instance.json'), 'utf8');
  writeFileSync(recordPath, secondRecord);
  await assert.rejects(run('run.sh', first, ['stop']), /identity|ownership/i);
  await assert.rejects(run('seed.sh'), /identity|ownership/i);
  writeFileSync(recordPath, record);
  await run('run.sh', first, ['stop']);
  assert.equal((await ids(second.port)).length, 4);
  // Restart keeps presence: the seeded examples stay listed, and reseeding is repeat-safe.
  await run('run.sh'); assert.equal((await list()).length, 4);
  await run('seed.sh'); assert.equal((await list()).length, 4);
  await run('run.sh', first, ['stop']);
  mkdirSync(join(first.home, 'run'), { recursive: true });
  writeFileSync(recordPath, JSON.stringify({ ...JSON.parse(record), pid: 99999999 }));
  await run('run.sh'); await run('run.sh', first, ['stop']);
  const occupied = createServer(); await new Promise<void>(r => occupied.listen(first.port, '127.0.0.1', r));
  try { await assert.rejects(run('run.sh'), /occupied|in use/i); } finally { occupied.close(); }
});
