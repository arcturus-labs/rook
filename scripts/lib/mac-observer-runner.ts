import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { processInfo, saveRecord, type Instance } from './mac-observer-state.js';

// Detached supervisor: never persist arbitrary stdout/stderr, parser errors or
// environment values. Only the runtime's fixed diagnostic vocabulary is retained.
const record = JSON.parse(process.env.ROOK_MAC_INSTANCE!) as Instance;
const path = join(record.home, 'run/mac-observer.json');
const log = join(record.home, 'logs/mac-observer.log');
mkdirSync(join(record.home, 'logs'), { recursive: true, mode: 0o700 });
function diagnostic(line: string): string {
  try {
    const item = JSON.parse(line);
    if (item.component !== 'rook.mac-observer' || !['runtime', 'activation', 'configuration'].includes(item.operation) || !['started', 'stopped', 'success', 'failure', 'invalid'].includes(item.outcome)) return '';
    return JSON.stringify({ component: 'rook.mac-observer', operation: item.operation, outcome: item.outcome }) + '\n';
  } catch { return ''; }
}
function retain(diagnostics: string) {
  if (!diagnostics) return;
  try {
    if (existsSync(log) && statSync(log).size + Buffer.byteLength(diagnostics) > 65536) {
      rmSync(log + '.2', { force: true });
      if (existsSync(log + '.1')) renameSync(log + '.1', log + '.2');
      renameSync(log, log + '.1');
    }
    appendFileSync(log, diagnostics, { mode: 0o600 });
  } catch { /* Never log filesystem errors or raw output. */ }
}
let buffer = '';
let discard = false;
function output(chunk: Buffer) {
  // A pipe read can contain hundreds of diagnostics. Per-line synchronous I/O
  // starves the event loop (including SIGTERM) on a slow sink. Batch each read,
  // keeping every write within the retained-file bound and preserving order.
  let pending = '';
  for (const byte of chunk) {
    if (byte === 10) {
      if (!discard) {
        const safe = diagnostic(buffer);
        if (pending.length + safe.length > 65536) { retain(pending); pending = ''; }
        pending += safe;
      }
      buffer = ''; discard = false;
    } else if (!discard) {
      if (buffer.length >= 1024) { buffer = ''; discard = true; }
      else buffer += String.fromCharCode(byte);
    }
  }
  retain(pending);
}
saveRecord(path, { ...record, pid: process.pid, started: processInfo(process.pid)!.started });
const child = spawn(record.executable!, [`--rook-mac-child=${record.token}`], {
  cwd: record.root, stdio: ['ignore', 'ignore', 'pipe'],
  env: { ...process.env, ROOK_MAC_INSTANCE: undefined, ROOK_HOME: record.home, ROOK_PORT: String(record.port), LOG_LEVEL: record.logLevel, OBSERVER_REACTIVATE_PERIOD_SECONDS: String(record.period) },
});
child.stderr!.on('data', output);
let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => { stopping = true; child.kill('SIGTERM'); });
child.once('error', () => process.exit(1));
child.once('exit', code => process.exit(stopping ? 0 : (code || 1)));
if (child.pid) {
  try {
    const childInfo = processInfo(child.pid);
    if (!childInfo) throw new Error();
    saveRecord(path, { ...record, pid: process.pid, started: processInfo(process.pid)!.started, childPid: child.pid, childStarted: childInfo.started });
  } catch { child.kill('SIGTERM'); process.exitCode = 1; }
}
