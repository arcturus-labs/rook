import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, realpathSync, rmSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { configuration, projectRoot, resolveHome } from '../service/config.js';

// Resolve existing ancestors too: ~/.rook may not exist, and a parent may be a symlink.
function canonical(path: string): string {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(canonical(parent), path.slice(parent.length + 1));
}
const options = configuration();
const home = canonical(options.home);
const root = realpathSync(projectRoot);
const { port } = options;
const base = `http://127.0.0.1:${port}`;
const directory = join(home, 'run');
const recordPath = join(directory, 'instance.json');
const command = process.argv[2];
type Instance = { pid: number; token: string; root: string; home: string; port: number };
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
function readRecord(): Instance | undefined {
  if (!existsSync(recordPath)) return;
  try {
    const record = JSON.parse(readFileSync(recordPath, 'utf8')) as Instance;
    if (record.root !== root || record.home !== home || record.port !== port || !Number.isInteger(record.pid) || record.pid <= 1 || typeof record.token !== 'string' || !/^[\da-f-]{36}$/.test(record.token)) throw new Error();
    return record;
  } catch { throw new Error('Managed instance ownership/identity mismatch; refusing operation'); }
}
function alive(record: Instance): boolean {
  try { process.kill(record.pid, 0); return true; } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false; throw error; }
}
function owned(record: Instance): boolean {
  if (!alive(record)) return false;
  const args = execFileSync('ps', ['-p', String(record.pid), '-o', 'command='], { encoding: 'utf8' }).trim();
  if (!args.includes(join(root, 'service/dist/main.js')) || !args.endsWith(`--rook-managed=${record.token}`)) throw new Error('Managed process identity mismatch; refusing operation');
  return true;
}
async function verify(record: Instance) {
  if (!owned(record)) throw new Error('Managed instance is not running');
  const response = await fetch(`${base}/rook/managed-instance`, { headers: { 'x-rook-instance': record.token }, signal: AbortSignal.timeout(1500) });
  if (!response.ok) throw new Error('Managed server identity verification failed');
  const actual = await response.json();
  if (actual.pid !== record.pid || actual.home !== home || actual.port !== port || actual.root !== root) throw new Error('Managed server identity mismatch');
}
function newerThan(path: string, timestamp: number): boolean {
  if (!existsSync(path)) return true;
  const stat = statSync(path);
  if (!stat.isDirectory()) return stat.mtimeMs > timestamp;
  return readdirSync(path).filter(n => !['node_modules', 'dist', 'test-results', 'playwright-report'].includes(n)).some(n => newerThan(join(path, n), timestamp));
}
function build(name: 'service' | 'client', output: string) {
  const cwd = join(root, name);
  const stamp = join(cwd, 'node_modules/.rook-dependencies');
  const lock = join(cwd, 'package-lock.json');
  if (!existsSync(stamp) || statSync(stamp).mtimeMs < statSync(lock).mtimeMs) {
    execFileSync('npm', ['ci'], { cwd, stdio: 'inherit' }); writeFileSync(stamp, 'installed');
  }
  const target = join(cwd, output);
  if (!existsSync(target) || newerThan(cwd, statSync(target).mtimeMs)) execFileSync('npm', ['run', 'build'], { cwd, stdio: 'inherit' });
}
async function freePort() {
  const probe = createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once('error', () => reject(new Error('Port is occupied; refusing to reuse an unrelated service')));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve()));
  });
}
async function main() {
  if (!['start', 'stop', 'seed'].includes(command ?? '')) throw new Error('Usage: scripts/run.sh [start|stop] or scripts/seed.sh');
  // Fail closed for case aliases, including on case-insensitive macOS volumes where
  // realpath preserves the caller's spelling. This guard precedes all mkdir/write calls.
  if (command === 'seed' && (home.toLowerCase() === canonical(resolveHome()).toLowerCase() || port === 7665)) throw new Error('Cannot push seed data to the production service (home ~/.rook OR port 7665)');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const lock = join(directory, 'lock');
  try { mkdirSync(lock); } catch { throw new Error('Instance operation locked. If a previous script crashed, verify it has exited before removing home/run/lock.'); }
  try {
    const record = readRecord();
    if (command === 'seed') {
      if (!record) throw new Error('Seeding requires a verified managed instance started by scripts/run.sh');
      await verify(record);
      const { seed } = await import('../service/dev/seed.js');
      await seed(base); console.info('Seeded 3 example environments (repeat-safe upserts).'); return;
    }
    if (record && owned(record)) {
      if (command === 'stop') {
        process.kill(record.pid, 'SIGTERM');
        for (let i = 0; i < 100 && alive(record); i++) await pause(100);
        if (alive(record)) throw new Error('Managed service did not stop; record retained for inspection');
        rmSync(recordPath); console.info('Stopped selected managed service.'); return;
      }
      await verify(record); console.info(`Already running: ${base}/rook/client/`); return;
    }
    if (record) rmSync(recordPath);
    if (command === 'stop') { console.info('Selected managed service is not running.'); return; }
    await freePort();
    build('client', 'dist/index.html'); build('service', 'dist/main.js');
    mkdirSync(join(home, 'logs'), { recursive: true, mode: 0o700 });
    const output = openSync(join(home, 'logs/launcher.log'), 'a', 0o600);
    const token = randomUUID();
    const child = spawn(process.execPath, [join(root, 'service/dist/main.js'), `--rook-managed=${token}`], {
      cwd: root, detached: true, stdio: ['ignore', output, output],
      env: { ...process.env, ROOK_HOME: home, ROOK_PORT: String(port), LOG_LEVEL: options.logLevel },
    });
    closeSync(output); child.unref();
    if (!child.pid) throw new Error('Could not start service');
    const started = { pid: child.pid, token, home, port, root };
    writeFileSync(recordPath, JSON.stringify(started), { mode: 0o600 });
    for (let i = 0; i < 80; i++) {
      try { await verify(started); console.info(`Ready: ${base}/rook/client/\nHome: ${home}\nLogs: ${home}/logs/service.log (launcher.log for startup)`); return; }
      catch { if (!alive(started)) break; await pause(100); }
    }
    if (owned(started)) process.kill(started.pid, 'SIGTERM');
    rmSync(recordPath, { force: true }); throw new Error(`Startup failed; inspect ${home}/logs/launcher.log`);
  } finally { rmSync(lock, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'Managed operation failed'); process.exitCode = 1; });
