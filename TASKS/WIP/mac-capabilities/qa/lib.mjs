// Shared isolated-product helpers for the Mac capabilities QA. Run from the
// repository root. Never uses ~/.rook or port 7665; never reads app documents.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, copyFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import assert from 'node:assert/strict';

export const qaDir = dirname(fileURLToPath(import.meta.url));
export const root = resolve(qaDir, '../../../..');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function until(fn, timeout = 20000) {
  const end = Date.now() + timeout; let last;
  do { try { const v = await fn(); if (v) return v; } catch (e) { last = e; } await sleep(250); } while (Date.now() < end);
  throw last ?? new Error('condition timeout');
}
export async function freePort() {
  const port = await new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  assert.notEqual(port, 7665);
  return port;
}
export function productEnv(home, port, extra = {}) {
  assert.ok(home.startsWith(tmpdir()) || home.startsWith('/private/var') || home.startsWith('/var/folders') || home.startsWith('/tmp'), 'QA home must be temporary');
  return { ...process.env, ROOK_HOME: home, ROOK_PORT: String(port), LOG_LEVEL: 'debug', OBSERVER_REACTIVATE_PERIOD_SECONDS: '2', ENVIRONMENT_ACTIVATION_TTL_SECONDS: '900', ENVIRONMENT_GC_RUN_PERIOD_SECONDS: '5', ...extra };
}
export function script(env, name, command = 'start') {
  return execFileSync(join(root, 'scripts', name), [command], { env, timeout: 120000, stdio: 'pipe' }).toString();
}
export function buildProbe(dir) {
  const probe = join(dir, 'qa-probe');
  execFileSync('swiftc', [join(qaDir, 'probe.swift'), '-o', probe]);
  return probe;
}
export const focus = probe => JSON.parse(execFileSync(probe, [], { encoding: 'utf8' }));
export async function activateApp(probe, id) {
  execFileSync('open', ['-b', id]);
  await until(() => { execFileSync(probe, ['activate', id]); return focus(probe).id === id; });
  assert.equal(focus(probe).regular, true);
}
export const api = base => ({
  async list() { const r = await fetch(`${base}/rook/environments`); assert.equal(r.status, 200); return r.json(); },
  async detail(id) { const r = await fetch(`${base}/rook/environments/detail?environment_id=${encodeURIComponent(id)}`); assert.equal(r.status, 200); return r.json(); },
});
export function sdefFacts(paths) {
  return JSON.parse(execFileSync('python3', ['-I', join(qaDir, 'sdef-facts.py'), ...paths], { encoding: 'utf8' }));
}
export function renderExpected(environment_id, capability) {
  return execFileSync(join(root, 'service/node_modules/.bin/tsx'), [join(qaDir, 'render-applescript.ts')], { input: JSON.stringify({ environment_id, capability }), encoding: 'utf8' });
}
// Disposable regular GUI app bundle with publisher artifacts; the executable is
// compiled once and copied. Returns the .app path.
export function fixtureExecutable(dir) {
  const exe = join(dir, 'fixture-exe');
  execFileSync('swiftc', ['-target', 'arm64-apple-macosx14.0', join(qaDir, 'fixture-app.swift'), '-o', exe]);
  return exe;
}
export function makeFixtureApp(dir, exe, name, bundleId, files) {
  const app = join(dir, `${name}.app`);
  mkdirSync(join(app, 'Contents/MacOS'), { recursive: true });
  copyFileSync(exe, join(app, 'Contents/MacOS/fixture'));
  chmodSync(join(app, 'Contents/MacOS/fixture'), 0o755);
  writeFileSync(join(app, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>${bundleId}</string>
<key>CFBundleName</key><string>${name}</string>
<key>CFBundleExecutable</key><string>fixture</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
</dict></plist>
`);
  for (const [rel, data] of Object.entries(files)) {
    const target = join(app, rel);
    mkdirSync(resolve(target, '..'), { recursive: true });
    writeFileSync(target, data);
  }
  return app;
}
