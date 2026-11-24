import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source = ts.transpile(readFileSync(new URL('../src/webmcp-page.ts', import.meta.url), 'utf8').replaceAll('export ', ''), { target: ts.ScriptTarget.ES2022 });
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(supported = true) {
  const messages: any[] = [], posts: any[] = [], executed: any[] = [], streams: any[] = [], intervals: (() => void)[] = [], retries: (() => void)[] = [];
  let tools: any[] = [];
  const context = new EventTarget() as any;
  context.getTools = async () => tools;
  context.executeTool = async (tool: any, args: object) => { executed.push({ tool, args }); if (tool.name === 'throws') throw new DOMException('private', 'DataError'); return '{"changed":true}'; };
  class Stream {
    closed = false;
    listeners: ((event: any) => void)[] = [];
    disconnects: (() => void)[] = [];
    onMessage = { addListener: (fn: (event: any) => void) => this.listeners.push(fn) };
    onDisconnect = { addListener: (fn: () => void) => this.disconnects.push(fn) };
    constructor() { streams.push(this); }
    disconnect() { this.closed = true; }
    onerror() { this.disconnects.forEach(fn => fn()); }
    postMessage(_message: object) {}
    emit(name: string, data: object = {}) { if (!this.closed) this.listeners.forEach(fn => fn({ event: name, data })); }
  }
  const window = new EventTarget() as any; window.top = window;
  const sandbox = vm.createContext({ URL, EventTarget, DOMException, Date, Math, JSON, crypto: globalThis.crypto,
    location: { href: 'https://example.test/page?q=1', origin: 'https://example.test' }, window, document: supported ? { modelContext: context } : {},
    console: { info() {} }, AbortSignal,
    setInterval: (fn: () => void) => { intervals.push(fn); return intervals.length; }, clearInterval() {},
    setTimeout: (fn: () => void, delay: number) => { if (delay === 3000) return 0; retries.push(fn); return retries.length; }, clearTimeout() {},
    chrome: { runtime: { connect: () => new Stream(), sendMessage: async (message: any) => { messages.push(message); return { token: `token-${messages.length}`, ok: true }; } } },
    fetch: async (url: string, input: any) => { posts.push({ url, body: JSON.parse(input.body) }); return { ok: true }; },
  });
  vm.runInContext(source, sandbox);
  const start = (hasBridge = false) => vm.runInContext(`webMcpPage('web:example.test/page',17665,${hasBridge})`, sandbox);
  const tool = { name: 'query', description: 'Query', window, inputSchema: { type: 'object' } };
  tools = [tool, { ...tool, window: {} }];
  // posts stays empty in every scenario: the page must never fetch loopback.
  return { sandbox, start, messages, posts, executed, streams, intervals, retries, context, tool,
    results: () => messages.filter(message => message.type === 'webmcp-result'), diffs: () => messages.filter(message => message.type === 'webmcp-diff'),
    setTools: (next: any[]) => { tools = next; } };
}
test('injected transport never creates a page-origin network connection', () => {
  assert.doesNotMatch(source, /\b(?:EventSource|fetch|WebSocket|XMLHttpRequest)\s*\(/);
});
test('page discovery filters frames, copies WebIDL fields, sends an added-only first diff and invokes the exact retained Tool', async () => {
  const f = fixture(); f.start(); await tick();
  f.streams[0].emit('ready'); await tick();
  const diff = f.diffs().at(-1);
  assert.deepEqual([...diff.added].map((t: any) => t.name), ['query']); assert.deepEqual([...diff.updated], []); assert.deepEqual([...diff.removed], []);
  assert.equal('window' in diff.added[0], false); assert.equal(diff.revision, 1);
  f.streams[0].emit('call', { call_id: 'one', tool_name: 'query', args: { x: 1 }, revision: diff.revision, registration_id: diff.added[0].registration_id, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.executed[0].tool, f.tool);
  // Sandbox objects come from another realm, so compare serialized messages.
  assert.deepEqual(JSON.parse(JSON.stringify(f.results().at(-1))), { type: 'webmcp-result', environmentId: 'web:example.test/page', token: diff.token, callId: 'one', result: { ok: true, value: '{"changed":true}' } });
  assert.equal(f.posts.length, 0, 'the page never submits the result itself');
  f.setTools([]); f.context.dispatchEvent(new Event('toolchange')); await tick();
  assert.deepEqual([...f.diffs().at(-1).removed], ['query']);
  f.streams[0].emit('call', { call_id: 'two', tool_name: 'query', args: {}, revision: diff.revision, registration_id: diff.added[0].registration_id, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.streams[0].closed, true);
  assert.equal(f.results().length, 1, 'closed transport does not execute calls');
  await f.start(); assert.equal(f.streams.length, 1);
  f.setTools([f.tool]); await f.start(); await tick(); assert.equal(f.streams.length, 2);
});
test('a stale revision on a dispatched call is rejected without re-deriving the tool by name', async () => {
  const f = fixture(); f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  const first = f.diffs().at(-1);
  // Same name, re-registered: the server dispatches against the revision it
  // still believes is current, but the document has already moved past it.
  f.setTools([{ ...f.tool, description: 'replacement' }]); f.context.dispatchEvent(new Event('toolchange')); await tick();
  const second = f.diffs().at(-1);
  assert.notEqual(second.revision, first.revision);
  f.streams[0].emit('call', { call_id: 'stale', tool_name: 'query', args: {}, revision: first.revision, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.executed.length, 0, 'the superseded revision never executes');
  assert.equal(f.results().at(-1).result.error.code, 'tool_unavailable');
  f.streams[0].emit('call', { call_id: 'current', tool_name: 'query', args: {}, revision: second.revision, registration_id: second.updated[0].registration_id, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.executed.length, 1, 'the current revision executes normally');
});
test('reconnect closes native retry and old results cannot cross generations', async () => {
  const f = fixture(); f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  f.streams[0].onerror(); f.streams[0].onerror(); assert.equal(f.retries.length, 1); assert.equal(f.streams[0].closed, true);
  f.retries[0](); await tick(); assert.equal(f.streams.length, 2);
  f.streams[1].emit('ready'); await tick(); assert.equal(f.executed.length, 0);
  f.sandbox.location.href = 'https://example.test/elsewhere'; f.intervals[0](); assert.equal(f.streams[1].closed, true);
});
test('deadline prevents resumed stale execution; navigation while executing drops result; errors hide site details', async () => {
  const f = fixture(); f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  const revision = f.diffs().at(-1).revision;
  f.streams[0].emit('call', { call_id: 'expired', tool_name: 'query', args: {}, revision, deadline: Date.now() - 1 }); await tick(); assert.equal(f.executed.length, 0);
  f.setTools([{ ...f.tool, name: 'throws' }]); f.context.dispatchEvent(new Event('toolchange')); await tick();
  const throwsRevision = f.diffs().at(-1).revision;
  f.streams[0].emit('call', { call_id: 'error', tool_name: 'throws', args: {}, revision: throwsRevision, registration_id: f.diffs().at(-1).added[0].registration_id, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.results()[0].result.error.code, 'invalid_input'); assert.equal(JSON.stringify(f.messages).includes('private'), false);
  let resolve!: (result: string) => void;
  f.context.executeTool = () => new Promise<string>(done => { resolve = done; }); f.setTools([f.tool]); f.context.dispatchEvent(new Event('toolchange')); await tick();
  const revision2 = f.diffs().at(-1).revision;
  f.streams[0].emit('call', { call_id: 'lost', tool_name: 'query', args: {}, revision: revision2, registration_id: f.diffs().at(-1).added[0].registration_id, deadline: Date.now() + 1000 }); await tick();
  f.streams[0].onerror(); resolve('secret'); await tick();
  assert.equal(f.results().length, 1); assert.equal(f.posts.length, 0);
});
test('sleep-like heartbeat silence closes the source and schedules exactly one reconnect', async () => {
  const f = fixture(); f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  const future = Date.now() + 60_000;
  f.sandbox.Date = class extends Date { static now() { return future; } };
  f.intervals[0](); f.intervals[0]();
  assert.equal(f.streams[0].closed, true); assert.equal(f.retries.length, 1);
  assert.equal(f.executed.length, 0);
});

test('empty, unsupported, polyfill-without-bridge, frame-only and failed discovery never register or open transport', async () => {
  for (const mode of ['empty', 'unsupported', 'polyfill', 'frame', 'failed']) {
    const f = fixture(mode !== 'unsupported');
    if (mode === 'empty') f.setTools([]);
    if (mode === 'polyfill') f.context.__isWebMCPPolyfill = true;
    if (mode === 'frame') f.setTools([{ ...f.tool, window: {} }]);
    if (mode === 'failed') f.context.getTools = async () => { throw new Error('private'); };
    assert.equal(await vm.runInContext('discoverWebMcpTools()', f.sandbox), false, mode);
    await f.start(); await tick();
    assert.equal(f.messages.length, 0, mode); assert.equal(f.streams.length, 0, mode);
    assert.equal(f.posts.length, 0, mode); assert.equal(f.sandbox.__rookWebMcp, undefined, mode);
  }
});
test('tools disappearing between initial check and connection cause no registration', async () => {
  const f = fixture(); let reads = 0;
  f.context.getTools = async () => ++reads === 1 ? [f.tool] : [];
  await f.start(); await tick();
  assert.equal(f.messages.length, 0); assert.equal(f.streams.length, 0);
});
test('null inputSchema/annotations are omitted, not sent as null; outputSchema is preserved', async () => {
  const f = fixture();
  f.setTools([{ name: 'q', description: 'd', inputSchema: null, annotations: null, outputSchema: { type: 'string' }, window: f.sandbox.window }]);
  f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  const added = f.diffs().at(-1).added[0];
  assert.equal(typeof added.registration_id, 'string');
  delete added.registration_id;
  assert.deepEqual({ ...added }, { name: 'q', description: 'd', outputSchema: { type: 'string' } });
});
test('tool.source is preferred over the legacy tool.window field', async () => {
  const f = fixture();
  const elsewhere = new EventTarget();
  f.setTools([{ name: 'q', description: 'd', window: elsewhere, source: f.sandbox.window }]);
  f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  assert.deepEqual([...f.diffs().at(-1).added].map((t: any) => t.name), ['q'], 'source identifies ownership even when the legacy window field disagrees');
});
test('discoverWebMcpTools attempts the bridge when native is absent but a bridge may be installed', async () => {
  const f = fixture(false);
  // This fixture models no real page/main-world bridge: the bridge adapter's
  // own postMessage call fails immediately, caught the same as any discovery error.
  assert.equal(await vm.runInContext('discoverWebMcpTools(true)', f.sandbox), true);
  assert.equal(await vm.runInContext('discoverWebMcpTools(false)', f.sandbox), false, 'without a bridge and without native, there is nothing to ask');
});
