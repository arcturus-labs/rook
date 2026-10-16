import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { observerConfiguration, projectRoot } from '../../service/config.js';
import { canonical, owned, pause, processInfo, readRecord, stopOwned, type Instance } from './mac-observer-state.js';

async function main() {
  const command = process.argv[2] ?? 'start';
  if (!['build', 'start', 'status', 'stop'].includes(command)) throw new Error('Usage: scripts/mac-observer.sh [build|start|status|stop]');
  const options = observerConfiguration();
  const root = realpathSync(projectRoot);
  const home = canonical(options.home);
  const identity = { root, home, port: options.port, logLevel: options.logLevel, period: options.observerReactivatePeriodSeconds };
  const directory = join(home, 'run');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, 'mac-observer.json');
  const lock = join(directory, 'mac-observer.lock');
  try { mkdirSync(lock, { mode: 0o700 }); }
  catch { throw new Error('Mac observer operation locked; verify previous launcher exited before removing run/mac-observer.lock'); }
  try {
    const record = readRecord(path, identity);
    if (record) {
      const supervisor = owned(record);
      const child = owned(record, true);
      if (supervisor && child && command !== 'stop') {
        if (command === 'build') throw new Error('Stop the selected Mac observer before rebuilding');
        console.info(command === 'start' ? 'Already running: selected Mac observer.' : 'Selected Mac observer is running.'); return;
      }
      // Recover a verified orphan or partial startup; never silently adopt it.
      if (supervisor || child) await stopOwned(record);
      rmSync(path, { force: true });
      if (command === 'stop' && (supervisor || child)) { console.info('Stopped selected Mac observer.'); return; }
    }
    if (command === 'stop' || command === 'status') { console.info('Selected Mac observer is not running.'); return; }
    if (process.platform !== 'darwin') throw new Error('Mac observer requires macOS');
    const args = ['build', '--package-path', join(root, 'observers/mac'), '-c', 'release'];
    // Tool output is deliberately not retained: compiler failures can include
    // source paths. Run the documented Swift command directly for development.
    try { execFileSync('swift', args, { stdio: 'pipe', timeout: 120000 }); }
    catch { throw new Error('Mac observer build failed; run swift build directly for diagnostics'); }
    const bin = execFileSync('swift', [...args, '--show-bin-path'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 }).trim();
    const executable = realpathSync(join(bin, 'rook-mac-observer'));
    if (command === 'build') { console.info('Built Mac observer release executable.'); return; }
    const token = randomUUID();
    const initial: Instance = { ...identity, token, pid: process.pid, started: processInfo(process.pid)!.started, executable };
    const child = spawn(process.execPath, ['--import', join(root, 'service/node_modules/tsx/dist/loader.mjs'), join(root, 'scripts/lib/mac-observer-runner.ts'), `--rook-mac=${token}`], {
      cwd: root, detached: true, stdio: 'ignore', env: { ...process.env, ROOK_MAC_INSTANCE: JSON.stringify(initial) },
    });
    child.unref();
    await new Promise<void>((resolve, reject) => { child.once('spawn', resolve); child.once('error', () => reject(new Error('Could not start Mac observer supervisor'))); });
    // Runner publishes ownership before startup can be considered successful.
    // Do not race its atomic record write with a second parent-side write.
    for (let i = 0; i < 100; i++) {
      const started = readRecord(path, identity);
      if (started?.token === token && owned(started) && owned(started, true)) {
        await pause(300);
        if (owned(started) && owned(started, true)) { console.info('Started selected Mac observer.'); return; }
        break;
      }
      if (!processInfo(child.pid!)) break;
      await pause(50);
    }
    const failed = readRecord(path, identity);
    if (failed?.token === token) { await stopOwned(failed); rmSync(path, { force: true }); }
    else {
      const info = processInfo(child.pid!);
      if (info) await stopOwned({ ...initial, pid: child.pid!, started: info.started });
    }
    throw new Error('Mac observer startup failed; inspect selected home logs/mac-observer.log');
  } finally { rmSync(lock, { recursive: true, force: true }); }
}
main().catch(error => {
  const safe = [
    'Mac observer ownership mismatch; refusing operation',
    'Mac observer process identity mismatch; refusing operation',
    'Mac observer process identity could not be inspected',
    'Mac observer did not stop; ownership retained',
    'Mac observer build failed; run swift build directly for diagnostics',
    'Mac observer startup failed; inspect selected home logs/mac-observer.log',
    'Mac observer operation locked; verify previous launcher exited before removing run/mac-observer.lock',
    'Stop the selected Mac observer before rebuilding',
    'Usage: scripts/mac-observer.sh [build|start|status|stop]',
    'Mac observer requires macOS',
    'Invalid OBSERVER_REACTIVATE_PERIOD_SECONDS', 'Invalid ROOK_HOME', 'Invalid ROOK_PORT', 'Invalid LOG_LEVEL', 'Invalid settings.yml',
  ];
  console.error(error instanceof Error && safe.includes(error.message) ? error.message : 'Mac observer operation failed; inspect configuration and selected ownership/identity record.');
  process.exitCode = 1;
});
