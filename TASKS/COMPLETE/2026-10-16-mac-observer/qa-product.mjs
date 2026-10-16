// Run from repository root: node TASKS/WIP/2026-10-16-mac-observer/qa-product.mjs [--managed-outage-only]
// Actual GUI focus + real service/client; never reads or edits app documents.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import net from 'node:net';
import assert from 'node:assert/strict';
const require = createRequire(resolve('client/package.json'));
const { chromium, expect } = require('@playwright/test');
const home = mkdtempSync(join(tmpdir(), 'rook-mac-product-'));
const port = await new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
assert.notEqual(port, 7665);
const env = { ...process.env, ROOK_HOME: home, ROOK_PORT: String(port), LOG_LEVEL: 'debug', OBSERVER_REACTIVATE_PERIOD_SECONDS: '1', ENVIRONMENT_ACTIVATION_TTL_SECONDS: '6', ENVIRONMENT_GC_RUN_PERIOD_SECONDS: '1' };
const base = `http://127.0.0.1:${port}`;
const probe = join(home, 'qa-focus');
execFileSync('swiftc', ['TASKS/WIP/2026-10-16-mac-observer/qa-focus.swift', '-o', probe]);
const focus = () => JSON.parse(execFileSync(probe, [], { encoding: 'utf8' }));
const prior = focus().id;
const run = (script, command = 'start', overrides = {}) => execFileSync(resolve('scripts', script), [command], { env: { ...env, ...overrides }, timeout: 90000, stdio: 'pipe' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const evidence = { home, port, steps: [], cleanup: {} };
const save = () => writeFileSync(join(home, 'qa-summary.json'), JSON.stringify(evidence, null, 2));
const mark = step => { evidence.steps.push(step); save(); console.log(`PASS ${step}`); };
function managedDiagnostics() {
  const records = [];
  for (const suffix of ['', '.1', '.2']) {
    const path = join(home, 'logs', 'mac-observer.log' + suffix);
    if (!existsSync(path)) continue;
    assert.ok(statSync(path).size <= 65536);
    for (const line of readFileSync(path, 'utf8').split('\n').filter(Boolean)) {
      const record = JSON.parse(line);
      assert.deepEqual(Object.keys(record).sort(), ['component', 'operation', 'outcome']);
      assert.equal(record.component, 'rook.mac-observer');
      assert.ok(['runtime', 'activation', 'configuration'].includes(record.operation));
      assert.ok(['started', 'stopped', 'success', 'failed', 'invalid'].includes(record.outcome));
      // Exact keys and fixed vocab exclude app IDs/names, paths, metadata,
      // arbitrary errors and response bodies, not just selected secret markers.
      records.push(record);
    }
  }
  return records;
}
const failedCount = () => managedDiagnostics().filter(r => r.operation === 'activation' && r.outcome === 'failed').length;
async function until(fn, timeout = 15000) { const end = Date.now() + timeout; let last; do { try { if (await fn()) return; } catch (e) { last = e; } await sleep(200); } while (Date.now() < end); throw last ?? new Error('condition timeout'); }
async function list() { const r = await fetch(`${base}/rook/environments`); assert.equal(r.status, 200); return r.json(); }
async function detail(id) { const r = await fetch(`${base}/rook/environments/detail?environment_id=${encodeURIComponent('mac:' + id)}`); assert.equal(r.status, 200); return r.json(); }
async function activate(id) { execFileSync('open', ['-b', id]); await until(() => { execFileSync(probe, [id]); return focus().id === id; }); assert.equal(focus().regular, true); }
const apps = ['com.apple.finder', 'com.apple.Notes', 'com.apple.calculator'];
let browser;
console.log(`QA evidence home: ${home}; port: ${port}`);
try {
  run('run.sh'); run('mac-observer.sh');
  mark('actual owned service/helper started in isolated home and free nonproduction port');
  if (process.argv.includes('--managed-outage-only')) {
    await activate(apps[0]);
    await until(async () => Object.hasOwn(await list(), 'mac:' + apps[0]));
    mark('actual native Finder focus delivered to real service before diagnostic outage');
    const before = failedCount();
    run('run.sh', 'stop');
    await until(() => failedCount() > before);
    evidence.managedOutageDiagnostics = { failedBefore: before, failedDuring: failedCount(), exactFixedFields: true, perFileBoundBytes: 65536 };
    mark('actual managed outage retains new activation/failed diagnostics with exact fixed fields/vocabulary and bounded files; no private extras');
    run('run.sh');
    await until(async () => Object.hasOwn(await list(), 'mac:' + focus().id));
    await until(() => managedDiagnostics().some(r => r.operation === 'activation' && r.outcome === 'success'));
    mark('real service restart recovers actual current native focus with managed success diagnostics');
  } else {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(`${base}/rook/client/`);
  for (const id of apps) {
    await activate(id);
    await until(async () => Object.hasOwn(await list(), 'mac:' + id));
    const data = await detail(id);
    assert.deepEqual(Object.keys(data.metadata), ['title']);
    assert.equal(typeof data.metadata.title, 'string');
    assert.deepEqual(data.capabilities, []);
    await page.goto(`${base}/rook/client/`);
    await page.getByRole('link', { name: new RegExp('mac:' + id.replaceAll('.', '\\.')) }).click();
    await expect(page).toHaveURL(`${base}/rook/client/environments/${encodeURIComponent('mac:' + id)}`);
    await expect(page.getByText('Capabilities', { exact: true })).toBeVisible();
    await expect(page.getByText('No capabilities', { exact: true })).toBeVisible();
    await expect(page.getByText('No reminders', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: /Metadata/ }).click();
    await expect(page.getByText(JSON.stringify(data.metadata, null, 2), { exact: true })).toBeVisible();
    mark(`native focus + real API minimal metadata + semantic client list/detail: ${id}`);
  }
  await sleep(9500);
  assert.equal(focus().id, apps[2]);
  assert.deepEqual(Object.keys(await list()).sort(), ['mac:' + apps[2]]);
  await detail(apps[0]);
  mark('current-only refresh keeps Calculator active; Finder/Notes expire after TTL+GC; saved Finder detail remains');
  run('mac-observer.sh', 'stop');
  // Stopping selected helper must not stop its separately owned service.
  await list();
  await sleep(9500); assert.deepEqual(await list(), {});
  mark('helper stop leaves service alive; all presence expires');
  await activate(apps[0]); run('mac-observer.sh');
  await until(async () => Object.hasOwn(await list(), 'mac:' + apps[0]));
  mark('helper restart samples actual Finder focus');
  await page.goto(`${base}/rook/client/`);
  await expect(page.getByRole('link', { name: /mac:com\.apple\.finder/ })).toBeVisible();
  const failuresBeforeOutage = failedCount();
  run('run.sh', 'stop');
  await expect(page.getByRole('alert')).toContainText('Cannot connect', { timeout: 8000 });
  await expect(page.getByRole('link', { name: /mac:com\.apple\.finder/ })).toBeVisible();
  await activate(apps[1]); await sleep(2200); await activate(apps[2]); await sleep(2200);
  assert.match(run('mac-observer.sh', 'status').toString(), /running/);
  await until(() => failedCount() > failuresBeforeOutage);
  evidence.managedOutageDiagnostics = { failedBefore: failuresBeforeOutage, failedDuring: failedCount(), exactFixedFields: true, perFileBoundBytes: 65536 };
  mark('actual managed outage retains new activation/failed diagnostics with exact fixed fields/vocabulary and bounded files; no private extras');
  run('run.sh');
  await until(async () => Object.hasOwn(await list(), 'mac:' + apps[2]));
  await sleep(2500);
  assert.deepEqual(Object.keys(await list()), ['mac:' + apps[2]]);
  await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByRole('link', { name: /mac:com\.apple\.calculator/ })).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('link', { name: /mac:com\.apple\.Notes/ })).toHaveCount(0);
  mark('service outage retains client row/error; helper survives; restart recovers only actual current app without stale Finder/Notes replay');
  // A second selected home uses same service port but owns only its helper.
  const other = mkdtempSync(join(tmpdir(), 'rook-mac-other-'));
  evidence.otherHome = other;
  try {
    run('mac-observer.sh', 'start', { ROOK_HOME: other });
    run('mac-observer.sh', 'stop');
    assert.match(run('mac-observer.sh', 'status', { ROOK_HOME: other }).toString(), /running/);
    await list();
    mark('selected helper stop preserves second-home helper and real service');
  } finally { run('mac-observer.sh', 'stop', { ROOK_HOME: other }); }
  run('run.sh', 'stop'); run('run.sh');
  assert.deepEqual(await list(), {});
  await detail(apps[0]);
  mark('service restart without helper restores saved detail but empty active set');
  }
} catch (e) {
  evidence.failure = String(e); save(); throw e;
} finally {
  await browser?.close();
  for (const script of ['mac-observer.sh', 'run.sh']) {
    try { run(script, 'stop'); evidence.cleanup[script] = 'stopped'; } catch (e) { evidence.cleanup[script] = String(e); }
  }
  try { execFileSync(probe, [prior]); evidence.cleanup.focus = focus().id === prior ? 'restored' : 'not restored'; } catch { evidence.cleanup.focus = 'restore unavailable'; }
  save(); console.log(`QA evidence: ${join(home, 'qa-summary.json')}`);
}
assert.equal(evidence.cleanup['mac-observer.sh'], 'stopped');
assert.equal(evidence.cleanup['run.sh'], 'stopped');
assert.ok(managedDiagnostics().some(r => r.operation === 'activation' && r.outcome === 'failed'));
assert.ok(managedDiagnostics().some(r => r.operation === 'activation' && r.outcome === 'success'));
mark('managed failure and success diagnostics remain privacy-safe after recovery and owned shutdown');
