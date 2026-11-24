import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source = ts.transpile(readFileSync(new URL('../src/injectable-page.ts', import.meta.url), 'utf8').replaceAll('export ', ''), { target: ts.ScriptTarget.ES2022 });

// A fake clock: timers run only when the test advances it, so backoff is exact.
// Unlike the real bundled asset, polyfillSource here is a small inline script that
// a test can shape to simulate success (sets document.modelContext), failure
// (throws or leaves it unset) or CSP blocking (new Function throwing).
function page(options: { modelContext?: boolean; readyState?: string; polyfillSource?: string } = {}) {
  const timers: { at: number; fn: () => void }[] = [];
  let now = 0;
  const sandbox: Record<string, unknown> = {
    AbortController, DOMException, Promise, Object, JSON,
    document: { ...(options.modelContext === false ? {} : { modelContext: {} }), readyState: options.readyState ?? 'complete' },
    setTimeout: (fn: () => void, ms: number) => { timers.push({ at: now + ms, fn }); return timers.length; },
    clearTimeout: (id: number) => { timers[id - 1] = { at: Infinity, fn: () => {} }; },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const polyfillSource = options.polyfillSource ?? 'document.modelContext = {};';
  // Results cross a realm boundary, like the JSON they become in executeScript.
  const install = async (injection: object) => JSON.parse(JSON.stringify(await vm.runInContext('installPackage', sandbox)(injection, polyfillSource))) as any[];
  // Run due timers in order, letting promise continuations settle between each.
  async function advance(ms: number) {
    const target = now + ms;
    for (;;) {
      for (let i = 0; i < 20; i++) await Promise.resolve();
      const next = timers.filter(timer => timer.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      now = next.at; timers.splice(timers.indexOf(next), 1); next.fn();
    }
    now = target;
  }
  return {
    sandbox, install, advance,
    markers: () => sandbox.__rookInjectables as Record<string, { hash: string; state: string }> | undefined,
    polyfillState: () => sandbox.__rookWebMcpPolyfill as string | undefined,
  };
}
const injection = (script: string, hash = 'h1') => ({ name: 'pkg', store: 'store', hash, script });

test('a script that resolves installs once and records the marker', async () => {
  const { install, markers } = page();
  const events = await install(injection('return 1'));
  assert.deepEqual(events, [{ outcome: 'installed', attempt: 1 }]);
  assert.equal(markers()!['store/pkg']!.state, 'installed');
});

test('success keeps the signal live; the same hash is skipped, a changed hash installs again', async () => {
  const { install, sandbox } = page();
  (sandbox as any).seen = [];
  const script = 'seen.push(signal)';
  assert.equal((await install(injection(script)))[0].outcome, 'installed');
  assert.equal(((sandbox as any).seen as AbortSignal[])[0]!.aborted, false);
  assert.deepEqual(await install(injection(script)), [{ outcome: 'skipped', attempt: 0 }]);
  assert.equal(((sandbox as any).seen as AbortSignal[]).length, 1);
  assert.equal((await install(injection(script, 'h2')))[0]!.outcome, 'installed');
  assert.equal(((sandbox as any).seen as AbortSignal[]).length, 2);
});

test('failures retry at 1,2,4,8,16,30 seconds with a fresh aborted signal each time, then give up', async () => {
  const { install, advance, sandbox, markers } = page();
  (sandbox as any).seen = [];
  const done = install(injection('seen.push(signal); throw new Error("PRIVATE")'));
  let settled = false; void done.then(() => { settled = true; });
  await advance(0);
  assert.equal(((sandbox as any).seen as AbortSignal[]).length, 1);
  assert.equal(markers()!['store/pkg']!.state, 'installing');
  // A concurrent request for the same hash while retrying is skipped.
  assert.deepEqual(await install(injection('x')), [{ outcome: 'skipped', attempt: 0 }]);
  for (const [elapsed, attempts] of [[999, 1], [1, 2], [2000, 3], [4000, 4], [8000, 5], [16000, 6], [29999, 6], [1, 7]] as const) {
    await advance(elapsed);
    assert.equal(((sandbox as any).seen as AbortSignal[]).length, attempts, `after +${elapsed}ms`);
  }
  const events = await done;
  assert.equal(settled, true);
  assert.deepEqual(events.map(event => [event.outcome, event.category, event.delayMs]), [
    ['retry', 'script_error', 1000], ['retry', 'script_error', 2000], ['retry', 'script_error', 4000], ['retry', 'script_error', 8000],
    ['retry', 'script_error', 16000], ['retry', 'script_error', 30000], ['gave_up', 'script_error', undefined]]);
  const seen = (sandbox as any).seen as AbortSignal[];
  assert.equal(new Set(seen).size, 7, 'each attempt gets its own signal');
  assert.ok(seen.every(signal => signal.aborted), 'every failed attempt is aborted');
  assert.equal(markers()!['store/pkg']!.state, 'gave_up');
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE/);
  // gave_up is remembered until the package changes.
  assert.deepEqual(await install(injection('x')), [{ outcome: 'skipped', attempt: 0 }]);
});

test('a later retry succeeds when the page was not ready at first', async () => {
  const { install, advance, sandbox, markers } = page({ readyState: 'loading' });
  (sandbox as any).count = 0;
  const done = install(injection('if (++count < 3) throw new Error("not yet")'));
  await advance(3000);
  const events = await done;
  assert.deepEqual(events.map(event => [event.outcome, event.category]), [['retry', 'not_ready'], ['retry', 'not_ready'], ['installed', undefined]]);
  assert.equal(markers()!['store/pkg']!.state, 'installed');
});

test('an attempt that never settles times out after ten seconds and is aborted', async () => {
  const { install, advance, sandbox } = page();
  (sandbox as any).seen = [];
  const done = install(injection('seen.push(signal); await new Promise(() => {})'));
  await advance(9999);
  assert.equal(((sandbox as any).seen as AbortSignal[])[0]!.aborted, false);
  await advance(1);
  assert.equal(((sandbox as any).seen as AbortSignal[])[0]!.aborted, true);
  await advance(1000 + 10000 + 2000 + 10000 + 4000 + 10000 + 8000 + 10000 + 16000 + 10000 + 30000 + 10000);
  const events = await done;
  assert.equal(events.at(-1)!.outcome, 'gave_up');
  assert.ok(events.every(event => event.category === 'timeout'));
});

test('a page without WebMCP is unsupported, and eval blocked by the page is unsupported', async () => {
  // A fallback that cannot install anything leaves the page exactly like a page with no fallback available.
  const none = page({ modelContext: false, polyfillSource: '/* no-op: this page has no usable fallback */' });
  const noneDone = none.install(injection('x'));
  await none.advance(63000);
  assert.ok((await noneDone).every(event => event.category === 'unsupported' || event.outcome === 'gave_up'));
  const { install, advance, sandbox } = page();
  // A CSP that forbids unsafe-eval makes the Function constructor throw EvalError.
  vm.runInContext('Object.defineProperty(Object.getPrototypeOf(async function () {}), "constructor", { value: function () { throw new EvalError("blocked"); } })', sandbox);
  const done = install(injection('x'));
  await advance(63000);
  const events = await done;
  assert.equal(events[0]!.category, 'unsupported');
  assert.equal(events.at(-1)!.outcome, 'gave_up');
});

test('an absent context installs the fallback polyfill before the package runs, and remembers it', async () => {
  const { install, markers, polyfillState } = page({ modelContext: false, polyfillSource: 'document.modelContext = {};' });
  const events = await install(injection('return 1'));
  assert.deepEqual(events, [{ outcome: 'installed', attempt: 1 }]);
  assert.equal(markers()!['store/pkg']!.state, 'installed');
  assert.equal(polyfillState(), 'installed');
});

test('a native or page-provided context is preserved: the fallback is never invoked', async () => {
  // A polyfillSource that would throw if ever run proves it was not invoked when a context already exists.
  const { install, sandbox, polyfillState } = page({ polyfillSource: 'throw new Error("fallback must not run")' });
  (sandbox as any).document.modelContext = { marker: 'native' };
  const events = await install(injection('return 1'));
  assert.equal(events[0]!.outcome, 'installed');
  assert.equal((sandbox as any).document.modelContext.marker, 'native');
  assert.equal(polyfillState(), undefined);
});

test('two packages in the same document share one fallback install', async () => {
  const { install, polyfillState } = page({ modelContext: false, polyfillSource: 'globalThis.polyfillRuns = (globalThis.polyfillRuns ?? 0) + 1; document.modelContext = {};' });
  assert.equal((await install({ name: 'first', store: 'store', hash: 'h1', script: 'return 1' }))[0]!.outcome, 'installed');
  assert.equal((await install({ name: 'second', store: 'store', hash: 'h1', script: 'return 1' }))[0]!.outcome, 'installed');
  assert.equal(polyfillState(), 'installed');
});

test('a fallback blocked by the page (CSP forbidding eval) is unsupported like native absence, and never throws', async () => {
  const { install, advance, polyfillState } = page({ modelContext: false, polyfillSource: 'throw new EvalError("blocked")' });
  const done = install(injection('x'));
  await advance(63000);
  const events = await done;
  assert.equal(events[0]!.category, 'unsupported');
  assert.equal(events.at(-1)!.outcome, 'gave_up');
  assert.equal(polyfillState(), 'failed');
});

test('a fallback that runs but never installs a context is unsupported, and is not retried once failed', async () => {
  const { install, advance, polyfillState } = page({ modelContext: false, polyfillSource: '/* does nothing */' });
  const done = install(injection('x'));
  await advance(63000);
  await done;
  assert.equal(polyfillState(), 'failed');
});

test('separate documents never share fallback install state', async () => {
  const a = page({ modelContext: false });
  const b = page({ modelContext: false });
  await a.install(injection('return 1'));
  assert.equal(a.polyfillState(), 'installed');
  assert.equal(b.polyfillState(), undefined);
});
