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
  writeFileSync(executable, `#!/usr/bin/env node\nrequire('fs').writeFileSync(${JSON.stringify(join(temp, 'env.json'))}, JSON.stringify(process.env));\nprocess.stderr.write('private-marker\\n' + 'x'.repeat(5000) + '\\n');\nsetInterval(() => process.stderr.write('{"component":"rook.mac-observer","operation":"activation","outcome":"success"}\\n'.repeat(1000)), 5);\nprocess.on('SIGTERM', () => { process.title = 'exiting'; setTimeout(() => process.exit(0), 100); });\n`); chmodSync(executable, 0o700);
  const swift = join(bin, 'swift');
  writeFileSync(swift, `#!/bin/sh\necho build >> '${temp}/builds'\ncase "$*" in *--show-bin-path*) echo '${temp}';; esac\n`); chmodSync(swift, 0o700);
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, ROOK_HOME: home, ROOK_PORT: '17665', LOG_LEVEL: 'debug', OBSERVER_REACTIVATE_PERIOD_SECONDS: '2' };
  const run = (command: string, overrides = {}) => exec(join(projectRoot, 'scripts/mac-observer.sh'), [command], { env: { ...env, ...overrides }, timeout: 45000 });
  t.after(async () => { await run('stop').catch(() => {}); rmSync(temp, { recursive: true, force: true }); });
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
  assert.ok(existsSync(join(home, 'logs/mac-observer.log.2')), 'rotation retains exactly three bounded files');
  for (const suffix of ['', '.1', '.2']) {
    const path = join(home, `logs/mac-observer.log${suffix}`);
    if (existsSync(path)) { const data = readFileSync(path); assert.ok(data.length <= 65536); assert.ok(!data.includes('private-marker')); }
  }
  await run('stop'); assert.equal(existsSync(recordPath), false);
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
