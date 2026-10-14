import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';

// The worker is the MV3 entry point and needs Chrome APIs, so its contract is
// verified here: activation-only reporting with no retained lifecycle state.
const source = await readFile(new URL('../src/worker.ts', import.meta.url), 'utf8');

test('worker reports activation only, with alarms, panel behavior, and no retained lifecycle state', () => {
  for (const banned of ['deactivate', 'updatePresence', 'leaveFocus', 'counts(', 'viewed:', 'reported', 'observations', 'boundCache', 'CacheEntry', 'attentionThreshold', 'activationDwell', 'capabilityCacheTtl']) {
    assert.equal(source.includes(banned), false, `worker must not contain ${banned}`);
  }
  assert.match(source, /chrome\.alarms\.create/);
  assert.match(source, /chrome\.alarms\.onAlarm/);
  assert.match(source, /probe_and_report|probeAndReport/);
  assert.match(source, /\/rook\/environments\/activate/);
  // Toolbar click opens the native side panel; observation stays independent.
  assert.match(source, /openPanelOnActionClick/);
  assert.match(source, /chrome\.action/);
  assert.match(source, /chrome\.sidePanel/);
});

test('worker schedules and handles the wake-capable reactivation alarm', () => {
  assert.match(source, /chrome\.alarms\.create/);
  assert.match(source, /chrome\.alarms\.onAlarm/);
  assert.match(source, /rook-reactivate/);
  assert.match(source, /probe_and_report|probeAndReport/);
  assert.match(source, /\/rook\/environments\/activate/);
});

test('wake and startup re-query current focus instead of replaying history', () => {
  assert.match(source, /onStartup|onInstalled/);
  assert.match(source, /windows\.getAll|tabs\.query/);
});

// Behavioral coverage for independent reporting, alarm re-observation, and
// in-flight completion lives in report.test.ts (deterministic, no browser).
