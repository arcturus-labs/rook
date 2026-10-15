import { execFileSync, spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { configuration, projectRoot, resolveHome } from '../service/config.js';

// Lifecycle for the hands-on demo website (the same deterministic site the
// observer tests serve). It is managed like scripts/run.sh: an ownership record
// in the selected home, never a port-based kill, and it refuses the production
// home and ports so a demo can never be mistaken for real data.
function canonical(path: string): string {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(canonical(parent), path.slice(parent.length + 1));
}
const options = configuration();
const home = canonical(options.home);
const root = realpathSync(projectRoot);
const recordPath = join(home, 'run/stub-site.json');
const command = process.argv[2] ?? 'start';
type Instance = { pid: number; token: string; port: number; root: string };
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function readRecord(): Instance | undefined {
  if (!existsSync(recordPath)) return;
  try {
    const record = JSON.parse(readFileSync(recordPath, 'utf8')) as Instance;
    if (record.root !== root || !Number.isInteger(record.pid) || record.pid <= 1 || !Number.isInteger(record.port) || !/^[\da-f-]{36}$/.test(record.token)) throw new Error();
    return record;
  } catch { throw new Error('Stub site ownership record mismatch; refusing operation'); }
}
function alive(record: Instance): boolean {
  try { process.kill(record.pid, 0); return true; } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false; throw error; }
}
function owned(record: Instance): boolean {
  if (!alive(record)) return false;
  const args = execFileSync('ps', ['-p', String(record.pid), '-o', 'command='], { encoding: 'utf8' }).trim();
  if (!args.includes('serve-fixture.ts') || !args.endsWith(`--rook-stub=${record.token}`)) throw new Error('Stub site process identity mismatch; refusing operation');
  return true;
}
async function main() {
  if (!['start', 'stop'].includes(command)) throw new Error('Usage: scripts/stub-site.sh [start|stop] with STUB_SITE_PORT set');
  if (home.toLowerCase() === canonical(resolveHome()).toLowerCase()) throw new Error('Refusing the production home ~/.rook; set an isolated ROOK_HOME');
  const port = Number(process.env.STUB_SITE_PORT);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Set STUB_SITE_PORT to an unused nonproduction port (1024-65535)');
  if (port === 7665 || port === options.port) throw new Error('STUB_SITE_PORT must differ from the production port 7665 and the selected Rook service port');
  mkdirSync(join(home, 'run'), { recursive: true, mode: 0o700 });
  const record = readRecord();
  if (record && owned(record)) {
    if (command === 'stop') {
      process.kill(record.pid, 'SIGTERM');
      for (let i = 0; i < 100 && alive(record); i++) await pause(100);
      if (alive(record)) throw new Error('Stub site did not stop; record retained for inspection');
      rmSync(recordPath); console.info('Stopped stub site.'); return;
    }
    console.info(`Already running: http://127.0.0.1:${record.port}/`); return;
  }
  if (record) rmSync(recordPath);
  if (command === 'stop') { console.info('Stub site is not running.'); return; }
  const token = randomUUID();
  mkdirSync(join(home, 'logs'), { recursive: true, mode: 0o700 });
  const output = openSync(join(home, 'logs/stub-site.log'), 'a', 0o600);
  const tsx = join(root, 'observers/chrome/node_modules/.bin/tsx');
  const child = spawn(tsx, [join(root, 'observers/chrome/tests/serve-fixture.ts'), String(port), `--rook-stub=${token}`], { cwd: join(root, 'observers/chrome'), detached: true, stdio: ['ignore', output, output] });
  closeSync(output); child.unref();
  if (!child.pid) throw new Error('Could not start stub site');
  writeFileSync(recordPath, JSON.stringify({ pid: child.pid, token, port, root }), { mode: 0o600 });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base + '/', { signal: AbortSignal.timeout(1000) })).ok) {
        console.info(`Stub site ready: ${base}/\nVisit ${base}/docs/guide, ${base}/project/no-file/doc or ${base}/ with the Rook Chrome observer (service port set in its options).\nLog: ${home}/logs/stub-site.log`); return;
      }
    } catch { /* not listening yet */ }
    if (!alive({ pid: child.pid, token, port, root })) break;
    await pause(100);
  }
  try { process.kill(child.pid, 'SIGTERM'); } catch { /* already gone */ }
  rmSync(recordPath, { force: true }); throw new Error(`Stub site failed to start; inspect ${home}/logs/stub-site.log`);
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'Stub site operation failed'); process.exitCode = 1; });
