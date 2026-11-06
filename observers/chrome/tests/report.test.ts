import { test } from 'node:test';
import { strict as assert } from 'node:assert';

// Deterministic behavioral tests for the worker's probe-and-report contract.
// The worker module registers Chrome listeners at import, so tests install a
// minimal chrome stub first, then import the exported observe/probe_and_report
// with injected probe/send functions — no browser needed.
// Installed once: the worker module captures nothing at import except listener
// registration, and the trailing observeCurrentFocus() call runs against this
// stub (empty windows → focused() undefined → early return).
function installChromeStub() {
  (globalThis as any).chrome = {
    tabs: { onActivated: { addListener() {} }, onUpdated: { addListener() {} }, onRemoved: { addListener() {} }, query: async () => [] },
    webNavigation: { onHistoryStateUpdated: { addListener() {} } },
    webRequest: { onBeforeRequest: { addListener() {} }, onCompleted: { addListener() {} }, onErrorOccurred: { addListener() {} } },
    windows: { getAll: async () => [], onFocusChanged: { addListener() {} } },
    permissions: { onRemoved: { addListener() {} }, onAdded: { addListener() {} }, contains: async () => false },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    alarms: { clear: async () => {}, create: async () => {}, onAlarm: { addListener() {} } },
    runtime: { onConnect: { addListener() {} }, onMessage: { addListener() {} }, onStartup: { addListener() {} }, onInstalled: { addListener() {} } },
  };
}
installChromeStub();
const { observe, probe_and_report, reactivateAlarm, reactivatePeriodMs, scheduleAlarm } = await import('../src/worker.js');

const tab = { id: 7, url: 'https://example.org/a/b', title: 't' } as chrome.tabs.Tab;
const hit = [{ type: 'llms_txt' as const, text: 'cap' }];
const skill = { type: 'skill' as const, files: { 'SKILL.md': '---\nname: published-skill\n---\nbody\n' } };

test('discovered skills report at the level that published them, next to that level llms.txt', async () => {
  const sent: { id: string; capabilities: unknown[] }[] = [];
  const probeFn = async (level: string) => level === 'https://example.org' ? [...hit, skill] : level.endsWith('/a') ? [skill] : [];
  await observe('https://example.org/a/b', tab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn as any,
    (async (observation: { id: string; capabilities: unknown[] }) => { sent.push(observation); }) as any);
  assert.deepEqual(sent.map(observation => observation.id).sort(), ['web:example.org', 'web:example.org/a', 'web:example.org/a/b']);
  assert.deepEqual(sent.find(observation => observation.id === 'web:example.org')!.capabilities, [...hit, skill]);
  assert.deepEqual(sent.find(observation => observation.id === 'web:example.org/a')!.capabilities, [skill]);
  // The leaf still reports, and a published ancestor skill is never copied onto it.
  assert.deepEqual(sent.find(observation => observation.id === 'web:example.org/a/b')!.capabilities, []);
});

test('probes receive the configured service port and a Chrome host-grant check', async () => {
  const seen: { servicePort?: number; permitted?: (origin: string) => Promise<boolean> }[] = [];
  const probeFn = (async (_level: string, _fetcher: unknown, _log: unknown, options: { servicePort?: number }) => { seen.push(options); return []; }) as any;
  await probe_and_report('https://example.org/a/b', true, tab, 17665, probeFn, (async () => {}) as any);
  assert.equal(seen[0]?.servicePort, 17665);
  assert.equal(typeof seen[0]?.permitted, 'function');
});

test('leaf always reports while ancestors report only with content', async () => {
  const sent: string[] = [];
  const probeFn = async (level: string) => (level.endsWith('/a/b') || level === 'https://example.org' ? hit : []);
  await observe('https://example.org/a/b', tab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn as any,
    (async (observation: { id: string }) => { sent.push(observation.id); }) as any);
  assert.deepEqual(sent.sort(), ['web:example.org', 'web:example.org/a/b']);
});

test('leaf reports even when every probe misses', async () => {
  const sent: string[] = [];
  await observe('https://example.org/a/b', tab, { reactivatePeriod: 60, servicePort: 7665 }, (async () => []) as any,
    (async (observation: { id: string }) => { sent.push(observation.id); }) as any);
  assert.deepEqual(sent, ['web:example.org/a/b']);
});

test('slow ancestor does not block the leaf; in-flight probes finish independently', async () => {
  const order: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const probeFn = async (level: string) => {
    if (level === 'https://example.org') { await gate; order.push('ancestor'); return hit; }
    if (level.endsWith('/a/b')) order.push('leaf');
    return [];
  };
  const sent: string[] = [];
  const pending = observe('https://example.org/a/b', tab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn as any,
    (async (observation: { id: string }) => { sent.push(observation.id); }) as any);
  await new Promise(resolve => setTimeout(resolve, 50));
  // Leaf reported while the ancestor probe was still in flight.
  assert.deepEqual(sent, ['web:example.org/a/b']);
  release();
  await pending;
  assert.deepEqual(order, ['leaf', 'ancestor']);
  assert.deepEqual(sent.sort(), ['web:example.org', 'web:example.org/a/b']);
});

test('probe errors yield no ancestor report but the leaf still reports', async () => {
  const sent: string[] = [];
  const send = (async (observation: { id: string }) => { sent.push(observation.id); }) as any;
  await probe_and_report('https://example.org', false, tab, 7665, (async () => { throw new Error('unreachable'); }) as any, send);
  assert.deepEqual(sent, []);
  await probe_and_report('https://example.org/a/b', true, tab, 7665, (async () => { throw new Error('unreachable'); }) as any, send);
  assert.deepEqual(sent, ['web:example.org/a/b']);
});

test('reactivation alarm uses one stable name and the configured period', async () => {
  assert.equal(reactivateAlarm, 'rook-reactivate');
  assert.equal(reactivatePeriodMs(60), 60_000);
  assert.equal(reactivatePeriodMs(120), 120_000);
  // Production scheduling routes through the tested helper: cleared then
  // recreated with the period converted to alarm minutes.
  const calls: { name: string; options: { periodInMinutes: number } }[] = [];
  const cleared: string[] = [];
  (globalThis as any).chrome.alarms.clear = async (name: string) => { cleared.push(name); };
  (globalThis as any).chrome.alarms.create = async (name: string, options: { periodInMinutes: number }) => { calls.push({ name, options }); };
  await scheduleAlarm({ reactivatePeriod: 60, servicePort: 7665 });
  assert.deepEqual(cleared, ['rook-reactivate']);
  assert.deepEqual(calls, [{ name: 'rook-reactivate', options: { periodInMinutes: 1 } }]);
});

test('repeated observations of the same focus each report independently (periodic refresh)', async () => {
  const sent: string[] = [];
  const send = (async (observation: { id: string }) => { sent.push(observation.id); }) as any;
  const probeFn = (async () => []) as any;
  // Each alarm wake re-runs observe() for current focus: three wakes, three leaf reports.
  for (let wake = 0; wake < 3; wake++) {
    await observe('https://example.org/a/b', tab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn, send);
  }
  assert.deepEqual(sent, ['web:example.org/a/b', 'web:example.org/a/b', 'web:example.org/a/b']);
});

test('new focus observation proceeds while an older focus probe is still in flight', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const sent: string[] = [];
  const send = (async (observation: { id: string }) => { sent.push(observation.id); }) as any;
  const firstTab = { id: 1, url: 'https://example.org/slow', title: 'slow' } as chrome.tabs.Tab;
  const secondTab = { id: 2, url: 'https://example.org/fast', title: 'fast' } as chrome.tabs.Tab;
  const probeFn = (async (level: string) => {
    if (level.endsWith('/slow')) { await gate; return hit; }
    return [];
  }) as any;
  const first = observe('https://example.org/slow', firstTab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn, send);
  await new Promise(resolve => setTimeout(resolve, 20));
  // Second focus does not wait for the first: it reports its own leaf immediately.
  await observe('https://example.org/fast', secondTab, { reactivatePeriod: 60, servicePort: 7665 }, probeFn, send);
  assert.ok(sent.includes('web:example.org/fast'));
  release();
  await first;
  // The late first-focus probe still completes independently afterward.
  assert.ok(sent.includes('web:example.org/slow'));
});
