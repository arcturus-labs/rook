import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, chmodSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectRoot, configuration, observerConfiguration } from '../config.js';
const exec = promisify(execFile);

test('Mac observer shares precedence and validates only its own bounded period', t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-mac-config-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const env = { ROOK_HOME: home, ROOK_PORT: '17665' };
  assert.equal(observerConfiguration(env, root).observerReactivatePeriodSeconds, 60);
  const settings = join(home, 'config/settings.yml');
  writeFileSync(settings, 'OBSERVER_REACTIVATE_PERIOD_SECONDS: 2\nLOG_LEVEL: warn\nROOK_PORT: 17667\n');
  assert.equal(observerConfiguration({ ROOK_HOME: home }, root).port, 17667);
  assert.equal(observerConfiguration(env, root).logLevel, 'warn');
  assert.equal(observerConfiguration(env, root).observerReactivatePeriodSeconds, 2);
  writeFileSync(join(root, '.env'), `ROOK_HOME=${home}\nROOK_PORT=17668\nLOG_LEVEL=debug\nOBSERVER_REACTIVATE_PERIOD_SECONDS=3\n`);
  assert.equal(observerConfiguration({}, root).home, home);
  assert.equal(observerConfiguration({}, root).port, 17668);
  assert.equal(observerConfiguration({}, root).logLevel, 'debug');
  assert.equal(observerConfiguration(env, root).observerReactivatePeriodSeconds, 3);
  assert.equal(observerConfiguration({ ...env, OBSERVER_REACTIVATE_PERIOD_SECONDS: '1' }, root).observerReactivatePeriodSeconds, 1);
  for (const value of ['', '0', '-1', '1.5', ' 2', '2e1', '2147484', 'private-marker']) {
    assert.throws(() => observerConfiguration({ ...env, OBSERVER_REACTIVATE_PERIOD_SECONDS: value }, root), /Invalid OBSERVER_REACTIVATE_PERIOD_SECONDS/);
  }
  assert.equal(observerConfiguration({ ...env, OBSERVER_REACTIVATE_PERIOD_SECONDS: '2147483' }, root).observerReactivatePeriodSeconds, 2147483);
  writeFileSync(settings, 'OBSERVER_REACTIVATE_PERIOD_SECONDS: private-marker\n');
  rmSync(join(root, '.env'));
  assert.equal(configuration(env, root).port, 17665);
  assert.throws(() => observerConfiguration(env, root), /Invalid OBSERVER_REACTIVATE_PERIOD_SECONDS/);
  writeFileSync(settings, 'UNKNOWN: secret\n');
  assert.throws(() => observerConfiguration(env, root), /Invalid settings.yml/);
});

test('Mac owned launcher builds, propagates configuration, isolates identity, recovers stale records and bounds logs', { timeout: 120000, skip: process.platform !== 'darwin' }, async t => {
  const temp = mkdtempSync(join(tmpdir(), 'rook-mac-launcher-'));
  const home = join(temp, 'home');
  const bin = join(temp, 'bin'); mkdirSync(bin);
  // Only the build tool is faked; the actual launcher, detached supervisor, process
  // identity checks, signal shutdown and logger run unchanged.
  const executable = join(temp, 'rook-mac-observer');
  writeFileSync(executable, `#!/usr/bin/env node\nrequire('fs').writeFileSync(${JSON.stringify(join(temp, 'env.json'))}, JSON.stringify(process.env));\nprocess.stderr.write('private-marker\\n' + 'x'.repeat(5000) + '\\n');\nsetInterval(() => process.stderr.write(('{"component":"rook.mac-observer","operation":"activation","outcome":"success"}\\n' + '{"component":"rook.mac-observer","operation":"activation","outcome":"failed","metadata":{"title":"private-marker"},"error":"private-marker"}\\n').repeat(500)), 5);\nprocess.on('SIGTERM', () => { process.title = 'exiting'; setTimeout(() => process.exit(0), 100); });\n`); chmodSync(executable, 0o700);
  const swift = join(bin, 'swift');
  writeFileSync(swift, `#!/bin/sh\necho build >> '${temp}/builds'\ncase "$*" in *--show-bin-path*) echo '${temp}';; esac\n`); chmodSync(swift, 0o700);
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, ROOK_HOME: home, ROOK_PORT: '17665', LOG_LEVEL: 'debug', OBSERVER_REACTIVATE_PERIOD_SECONDS: '2' };
  const run = async (command: string, overrides: Record<string, string> = {}) => {
    try { return await exec(join(projectRoot, 'scripts/mac-observer.sh'), [command], { env: { ...env, ...overrides }, timeout: 45000 }); }
    catch (error) {
      if (error instanceof Error) error.message += `\nFixture command: ${command}; selected home: ${overrides.ROOK_HOME ?? home}`;
      throw error;
    }
  };
  t.after(async () => {
    // Retain ownership evidence if shutdown fails; never delete control records
    // while a test-owned process might still be alive.
    await run('stop');
    const other = join(temp, 'other');
    if (existsSync(join(other, 'run/mac-observer.json'))) await run('stop', { ROOK_HOME: other, ROOK_PORT: '17666' });
    rmSync(temp, { recursive: true, force: true });
  });
  assert.match((await run('status')).stdout, /not running/);
  await run('build');
  assert.match((await run('start')).stdout, /Started/);
  const recordPath = join(home, 'run/mac-observer.json');
  const first = readFileSync(recordPath, 'utf8');
  const actual = JSON.parse(readFileSync(join(temp, 'env.json'), 'utf8'));
  assert.equal(actual.ROOK_HOME, realpathSync(home)); assert.equal(actual.ROOK_PORT, '17665');
  assert.equal(actual.LOG_LEVEL, 'debug'); assert.equal(actual.OBSERVER_REACTIVATE_PERIOD_SECONDS, '2');
  await assert.rejects(run('build'), /Stop.*before rebuilding/);
  assert.match((await run('start')).stdout, /Already running/);
  assert.equal(readFileSync(recordPath, 'utf8'), first);
  assert.match((await run('status')).stdout, /running/);
  await assert.rejects(run('stop', { ROOK_PORT: '17666' }), /ownership/i);
  await assert.rejects(run('stop', { OBSERVER_REACTIVATE_PERIOD_SECONDS: '3' }), /ownership/i);
  const other = join(temp, 'other');
  assert.match((await run('stop', { ROOK_HOME: other })).stdout, /not running/);
  assert.equal(readFileSync(recordPath, 'utf8'), first);
  // A copied record cannot authorize a process from another home.
  const otherRecord = join(other, 'run/mac-observer.json');
  writeFileSync(otherRecord, first);
  await assert.rejects(run('stop', { ROOK_HOME: other }), /ownership/i);
  rmSync(otherRecord);
  await run('start', { ROOK_HOME: other, ROOK_PORT: '17666' });
  await run('stop', { ROOK_HOME: other, ROOK_PORT: '17666' });
  assert.equal(readFileSync(recordPath, 'utf8'), first);
  const record = JSON.parse(first);
  writeFileSync(recordPath, JSON.stringify({ ...record, root: '/wrong-checkout' }));
  await assert.rejects(run('stop'), /ownership/i);
  writeFileSync(recordPath, JSON.stringify({ ...record, pid: process.pid }));
  await assert.rejects(run('stop'), /identity/i);
  writeFileSync(recordPath, first);
  await new Promise(r => setTimeout(r, 200));
  await run('stop'); assert.equal(existsSync(recordPath), false);
  let retainedFailed = false;
  assert.ok(existsSync(join(home, 'logs/mac-observer.log.2')), 'rotation retains exactly three bounded files');
  for (const suffix of ['', '.1', '.2']) {
    const path = join(home, `logs/mac-observer.log${suffix}`);
    if (existsSync(path)) {
      const data = readFileSync(path);
      assert.ok(data.length <= 65536);
      assert.ok(!data.includes('private-marker'));
      for (const line of data.toString('utf8').trim().split('\n')) {
        if (!line) continue;
        const diagnostic = JSON.parse(line);
        if (diagnostic.outcome === 'failed') {
          assert.deepEqual(diagnostic, { component: 'rook.mac-observer', operation: 'activation', outcome: 'failed' });
          retainedFailed = true;
        }
      }
    }
  }
  assert.ok(retainedFailed, 'native activation/failed diagnostic must survive managed retention');
  await assert.rejects(run('start', { OBSERVER_REACTIVATE_PERIOD_SECONDS: 'private-marker' }), error => !String(error).includes('private-marker'));
  assert.equal(existsSync(recordPath), false);
  assert.match((await run('stop')).stdout, /not running/);
  writeFileSync(recordPath, JSON.stringify({ ...record, pid: 2147483647, childPid: 2147483647 }));
  assert.match((await run('status')).stdout, /not running/);
  await run('start');
  // A killed supervisor leaves a verified child, never an unowned name/port kill.
  const orphan = JSON.parse(readFileSync(recordPath, 'utf8'));
  process.kill(orphan.pid, 'SIGKILL');
  await new Promise(r => setTimeout(r, 200));
  await run('stop');
  assert.equal(existsSync(recordPath), false);
});

test('Mac supervisor handles stop while a diagnostic burst reaches a slow log sink', { timeout: 60000, skip: process.platform !== 'darwin' }, async t => {
  const { spawn } = await import('node:child_process');
  const { randomUUID } = await import('node:crypto');
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'rook-mac-slow-log-')));
  const home = join(temp, 'home');
  mkdirSync(join(home, 'run'), { recursive: true });
  const trigger = join(temp, 'trigger');
  const entered = join(temp, 'entered');
  const ready = join(temp, 'ready');
  const preload = join(temp, 'slow-log.cjs');
  const executable = join(temp, 'rook-mac-observer');
  // Inject latency only into the supervisor's retained-log writes. This models
  // a slow filesystem deterministically, without loading the machine or relying
  // on the integration suite's intermittent scheduling conditions.
  writeFileSync(preload, `const fs = require('node:fs');
const original = fs.appendFileSync;
fs.appendFileSync = function(path, ...args) {
  const result = original.call(this, path, ...args);
  if (path === ${JSON.stringify(join(home, 'logs/mac-observer.log'))}) {
    fs.writeFileSync(${JSON.stringify(entered)}, 'entered');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  }
  return result;
};
require('node:module').syncBuiltinESMExports();
`);
  writeFileSync(executable, `#!/usr/bin/env node
const fs = require('node:fs');
process.on('SIGTERM', () => process.exit(0));
fs.writeFileSync(${JSON.stringify(ready)}, 'ready');
const timer = setInterval(() => {
  if (!fs.existsSync(${JSON.stringify(trigger)})) return;
  clearInterval(timer);
  process.stderr.write('{"component":"rook.mac-observer","operation":"activation","outcome":"success"}\\n'.repeat(1000));
}, 5);
setInterval(() => {}, 1000);
`);
  chmodSync(executable, 0o700);
  const identity = { root: realpathSync(projectRoot), home, port: 17665, logLevel: 'debug', period: 2 };
  const record = { ...identity, pid: process.pid, started: '', token: randomUUID(), executable };
  const env = { ...process.env, ROOK_HOME: home, ROOK_PORT: '17665', LOG_LEVEL: 'debug', OBSERVER_REACTIVATE_PERIOD_SECONDS: '2' };
  const supervisor = spawn(process.execPath, ['--require', preload, '--import', join(projectRoot, 'service/node_modules/tsx/dist/loader.mjs'), join(projectRoot, 'scripts/lib/mac-observer-runner.ts'), `--rook-mac=${record.token}`], {
    env: { ...env, ROOK_MAC_INSTANCE: JSON.stringify(record) }, stdio: 'ignore', detached: true,
  });
  supervisor.unref();
  const stop = () => exec(join(projectRoot, 'scripts/mac-observer.sh'), ['stop'], { env, timeout: 30000 });
  t.after(async () => {
    // A failed stop must retain its private ownership evidence for diagnosis.
    await stop();
    rmSync(temp, { recursive: true, force: true });
  });
  const waitFor = async (path: string) => {
    for (let i = 0; i < 200 && !existsSync(path); i++) await new Promise(r => setTimeout(r, 25));
    assert.ok(existsSync(path), `fixture did not become ready: ${path}`);
  };
  await waitFor(ready);
  await waitFor(join(home, 'run/mac-observer.json'));
  // The helper can publish ready just before the supervisor publishes child PID.
  for (let i = 0; i < 200; i++) {
    if (JSON.parse(readFileSync(join(home, 'run/mac-observer.json'), 'utf8')).childPid) break;
    await new Promise(r => setTimeout(r, 25));
  }
  assert.ok(JSON.parse(readFileSync(join(home, 'run/mac-observer.json'), 'utf8')).childPid);
  writeFileSync(trigger, 'go');
  await waitFor(entered);
  const result = await stop();
  assert.match(result.stdout, /Stopped/);
  assert.equal(existsSync(join(home, 'run/mac-observer.json')), false);
});

test('Mac launcher bootstraps missing dependencies from its own checkout before dispatch', async t => {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'rook-mac-bootstrap-')));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  mkdirSync(join(temp, 'scripts'));
  mkdirSync(join(temp, 'service'));
  mkdirSync(join(temp, 'bin'));
  const launcher = join(temp, 'scripts/mac-observer.sh');
  writeFileSync(launcher, readFileSync(join(projectRoot, 'scripts/mac-observer.sh')), { mode: 0o700 });
  const npm = join(temp, 'bin/npm');
  writeFileSync(npm, `#!/bin/sh
set -eu
[ "$PWD" = '${temp}/service' ] && [ "$*" = ci ]
echo installed >> '${temp}/installs'
mkdir -p node_modules/.bin
cat > node_modules/.bin/tsx <<'SHIM'
#!/bin/sh
printf '%s\\n' "$PWD" "$@"
SHIM
chmod 700 node_modules/.bin/tsx
`, { mode: 0o700 });
  const options = { cwd: tmpdir(), env: { ...process.env, PATH: `${join(temp, 'bin')}:${process.env.PATH}` } };
  const first = await exec(launcher, ['status'], options);
  assert.deepEqual(first.stdout.trim().split('\n'), [realpathSync(temp), 'scripts/lib/mac-observer.ts', 'status']);
  const second = await exec(launcher, ['stop'], options);
  assert.deepEqual(second.stdout.trim().split('\n'), [realpathSync(temp), 'scripts/lib/mac-observer.ts', 'stop']);
  assert.equal(readFileSync(join(temp, 'installs'), 'utf8'), 'installed\n');
});
