import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export type Identity = { root: string; home: string; port: number; logLevel: string; period: number };
export type Instance = Identity & { token: string; pid: number; started: string; childPid?: number; childStarted?: string; executable?: string };
export const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
export function canonical(path: string): string {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(canonical(parent), path.slice(parent.length + 1));
}
export function readRecord(path: string, identity: Identity): Instance | undefined {
  if (!existsSync(path)) return;
  try {
    const record = JSON.parse(readFileSync(path, 'utf8')) as Instance;
    if (Object.entries(identity).some(([key, value]) => record[key as keyof Identity] !== value) ||
        !Number.isInteger(record.pid) || record.pid <= 1 || !/^[\da-f-]{36}$/.test(record.token) || typeof record.started !== 'string' ||
        (record.childPid !== undefined && (!Number.isInteger(record.childPid) || record.childPid <= 1 || typeof record.childStarted !== 'string' || typeof record.executable !== 'string'))) throw new Error();
    return record;
  } catch { throw new Error('Mac observer ownership mismatch; refusing operation'); }
}
export function saveRecord(path: string, record: Instance) {
  const temporary = `${path}.${record.token}.tmp`;
  writeFileSync(temporary, JSON.stringify(record), { mode: 0o600 });
  renameSync(temporary, path);
}
export function processInfo(pid: number): { started: string; command: string } | undefined {
  try {
    const output = execFileSync('ps', ['-p', String(pid), '-o', 'lstart=', '-o', 'stat=', '-o', 'command='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const match = output.trimEnd().match(/^(.{24})\s+(\S+)\s+(.+)$/);
    if (!match) throw new Error('Mac observer process identity could not be inspected');
    // macOS marks exiting processes E before Z; their argv is already gone.
    if (/^[ZE]/.test(match[2]!)) return;
    return { started: match[1]!.trim(), command: match[3]!.trim() };
  } catch {
    // An inspection failure is not evidence that a live process is stale.
    try { process.kill(pid, 0); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return; }
    throw new Error('Mac observer process identity could not be inspected');
  }
}
export function owned(record: Instance, child = false): boolean {
  const pid = child ? record.childPid : record.pid;
  if (!pid) return false;
  const info = processInfo(pid);
  if (!info) return false;
  const started = child ? record.childStarted : record.started;
  const marker = child ? `--rook-mac-child=${record.token}` : `--rook-mac=${record.token}`;
  const script = child ? record.executable : join(record.root, 'scripts/lib/mac-observer-runner.ts');
  if (info.started !== started || !script || !info.command.includes(script) || !info.command.endsWith(marker)) throw new Error('Mac observer process identity mismatch; refusing operation');
  return true;
}
export async function stopOwned(record: Instance) {
  // Verify BOTH identities before sending any signal. A dead supervisor can leave
  // its child behind; recover it by its own token/start time, not name or port.
  const supervisor = owned(record);
  const child = owned(record, true);
  if (supervisor) process.kill(record.pid, 'SIGTERM');
  else if (child) process.kill(record.childPid!, 'SIGTERM');
  for (let i = 0; i < 100; i++) {
    // After signaling a verified identity, only WAIT. macOS may discard argv
    // before ps observes the zombie state. Never reinterpret that exit window
    // as a live identity mismatch, nor signal a reused PID during the wait.
    const parentNow = processInfo(record.pid);
    const childNow = record.childPid ? processInfo(record.childPid) : undefined;
    if ((!parentNow || parentNow.started !== record.started) && (!childNow || childNow.started !== record.childStarted)) return;
    await pause(100);
  }
  throw new Error('Mac observer did not stop; ownership retained');
}
