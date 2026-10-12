import { removeTestHome } from './cleanup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../app.js';

const SECRET = 'SECRET-marker-reminder-text';
const META_SECRET = 'SECRET-marker-metadata-value';

function readLogs(home: string): string[] {
  const directory = join(home, 'logs');
  return readdirSync(directory)
    .filter(name => name.endsWith('.log'))
    .flatMap(name => readFileSync(join(directory, name), 'utf8').trim().split('\n').filter(Boolean));
}

test('failed requests are correlatable by request id with redacted, useful diagnostics', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-log-test-')));
  const app = buildApp({ home, logLevel: 'info' });
  try {
    await app.inject({
      method: 'POST',
      url: '/rook/environments/activate',
      payload: { environment_id: 'web:example.com', reminders: SECRET, metadata: { note: META_SECRET } },
    });
    const bad = await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: '' } });
    assert.equal(bad.statusCode, 400);
    await app.close();
    const lines = readLogs(home);
    assert.ok(lines.length >= 4);
    const parsed = lines.map(line => JSON.parse(line));
    const failures = parsed.filter(entry => entry.outcome === 'failure' && entry.msg === 'Request failed');
    assert.equal(failures.length, 1);
    const failedId = failures[0].reqId;
    assert.equal(bad.headers['x-request-id'], failedId);
    assert.ok(typeof failedId === 'string' && failedId.length > 0);
    const completed = parsed.filter(entry => entry.msg === 'request completed' && entry.reqId === failedId);
    assert.equal(completed.length, 1);
    assert.equal(completed[0].res.statusCode, 400);
    const failure = failures[0];
    assert.ok(failure.err && typeof failure.err.stack === 'string' && failure.err.stack.includes('at '));
    assert.ok(failure.operation && failure.component === 'environment-service');
    const raw = lines.join('\n');
    assert.equal(raw.includes(SECRET), false);
    assert.equal(raw.includes(META_SECRET), false);
    assert.equal(raw.includes('web:example.com'), true);
  } finally {
    try { await app.close(); } catch { /* already closed */ }
    removeTestHome(home);
  }
});

test('rotating log files stay bounded under volume', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-log-test-')));
  const app = buildApp({ home, logLevel: 'info', logSize: '1K', logMaxFiles: 3 });
  try {
    for (let i = 0; i < 60; i++) {
      await app.inject({
        method: 'POST',
        url: '/rook/environments/activate',
        payload: { environment_id: `web:example-${i}.com`, metadata: { n: i } },
      });
    }
    await app.close();
    const files = readdirSync(join(home, 'logs')).filter(name => name.endsWith('.log'));
    assert.ok(files.length > 1, `expected rotation, saw: ${files.join(',')}`);
    assert.ok(files.length <= 4, `expected bounded retention, saw: ${files.join(',')}`);
    for (const line of readLogs(home)) assert.doesNotThrow(() => JSON.parse(line));
  } finally {
    try { await app.close(); } catch { /* already closed */ }
    removeTestHome(home);
  }
});

test('activation bookkeeping failure is logged with operation and outcome', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-log-bookkeeping-')));
  const app = buildApp({ home, logLevel: 'info' });
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(join(home, 'rook.sqlite'));
    db.exec("CREATE TRIGGER fail_record BEFORE UPDATE ON environments WHEN NEW.last_activation_requested_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'fail'); END");
    const response = await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:bookkeeping-fail.test' } });
    assert.equal(response.statusCode, 500);
    db.exec('DROP TRIGGER fail_record');
    db.close();
    await app.close();
    const entries = readLogs(home).map(line => JSON.parse(line)).filter(e => e.operation === 'environment.activate' && e.outcome === 'failure');
    assert.equal(entries.length, 1);
    assert.equal(entries[0].msg, 'Activation bookkeeping failed');
  } finally { await app.close(); removeTestHome(home); }
});

 test('lifecycle diagnostics identify sessions and refresh without URL secrets', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-log-id-')));
  const app = buildApp({ home, logLevel: 'info' });
  try {
    for (let i = 0; i < 2; i++) await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:user:SECRET_PASSWORD@example.com/private?token=SECRET_QUERY#SECRET_FRAGMENT' } });
    await app.inject({ method: 'POST', url: '/rook/environments/activate', payload: { environment_id: 'web:https://user:SECRET_PASSWORD@example.com/private?token=SECRET_QUERY' } });
    await app.close();
    const raw = readLogs(home).join('\n');
    for (const secret of ['SECRET_PASSWORD', 'SECRET_QUERY', 'SECRET_FRAGMENT']) assert.equal(raw.includes(secret), false);
    const entries = readLogs(home).map(line => JSON.parse(line)).filter(e => e.operation === 'environment.activate');
    assert.deepEqual(entries.map(e => e.presence), ['session_start', 'refresh', 'session_start']);
    assert.ok(entries.every(e => ['web:example.com/private', 'web:https://example.com/private'].includes(e.environmentId)));
  } finally { await app.close(); removeTestHome(home); }
});
