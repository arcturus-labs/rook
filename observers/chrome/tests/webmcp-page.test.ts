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
  const sandbox = vm.createContext({ URL, EventTarget, DOMException, Date, Math, JSON,
    location: { href: 'https://example.test/page?q=1' }, window, document: supported ? { modelContext: context } : {},
    console: { info() {} }, AbortSignal,
    setInterval: (fn: () => void) => { intervals.push(fn); return intervals.length; }, clearInterval() {},
    setTimeout: (fn: () => void) => { retries.push(fn); return retries.length; }, clearTimeout() {},
    chrome: { runtime: { connect: () => new Stream(), sendMessage: async (message: any) => { messages.push(message); return { token: `token-${messages.length}`, ok: true }; } } },
    fetch: async (url: string, input: any) => { posts.push({ url, body: JSON.parse(input.body) }); return { ok: true }; },
  });
  vm.runInContext(source, sandbox);
  const start = () => vm.runInContext("webMcpPage('web:example.test/page',17665)", sandbox);
  const tool = { name: 'query', description: 'Query', window, inputSchema: { type: 'object' } };
  tools = [tool, { ...tool, window: {} }];
  // posts stays empty in every scenario: the page must never fetch loopback.
  return { sandbox, start, messages, posts, executed, streams, intervals, retries, context, tool,
    results: () => messages.filter(message => message.type === 'webmcp-result'), setTools: (next: any[]) => { tools = next; } };
}
test('injected transport never creates a page-origin network connection', () => {
  assert.doesNotMatch(source, /\b(?:EventSource|fetch|WebSocket|XMLHttpRequest)\s*\(/);
});
test('page discovery filters frames, copies WebIDL fields, updates complete snapshots and invokes RegisteredTool', async () => {
  const f = fixture(); f.start(); await tick();
  f.streams[0].emit('ready'); await tick();
  const snapshot = f.messages.at(-1);
  assert.equal(snapshot.tools.length, 1); assert.equal('window' in snapshot.tools[0], false);
  assert.equal(snapshot.tools[0].name, 'query');
  f.streams[0].emit('call', { call_id: 'one', tool_name: 'query', args: { x: 1 }, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.executed[0].tool, f.tool);
  // Sandbox objects come from another realm, so compare serialized messages.
  assert.deepEqual(JSON.parse(JSON.stringify(f.results().at(-1))), { type: 'webmcp-result', environmentId: 'web:example.test/page', token: snapshot.token, callId: 'one', result: { ok: true, value: '{"changed":true}' } });
  assert.equal(f.posts.length, 0, 'the page never submits the result itself');
  f.setTools([]); f.context.dispatchEvent(new Event('toolchange')); await tick();
  assert.equal(f.messages.at(-1).tools.length, 0);
  f.streams[0].emit('call', { call_id: 'two', tool_name: 'query', args: {}, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.streams[0].closed, true);
  assert.equal(f.results().length, 1, 'closed transport does not execute calls');
  await f.start(); assert.equal(f.streams.length, 1);
  f.setTools([f.tool]); await f.start(); await tick(); assert.equal(f.streams.length, 2);
});
test('reconnect closes native retry and old results cannot cross generations', async () => {
  const f = fixture(); f.start(); await tick(); f.streams[0].emit('ready'); await tick();
  f.streams[0].onerror(); f.streams[0].onerror(); assert.equal(f.retries.length, 1); assert.equal(f.streams[0].closed, true);
  f.retries[0](); await tick(); assert.equal(f.streams.length, 2);
  f.streams[1].emit('ready'); await tick(); assert.equal(f.executed.length, 0);
  f.sandbox.location.href = 'https://example.test/elsewhere'; f.intervals[0](); assert.equal(f.streams[1].closed, true);
});
test('deadline prevents resumed stale execution; navigation while executing drops result; errors hide site details', async () => {
  const f = fixture(); f.start(); await tick();
  f.streams[0].emit('call', { call_id: 'expired', tool_name: 'query', args: {}, deadline: Date.now() - 1 }); await tick(); assert.equal(f.executed.length, 0);
  f.setTools([{ ...f.tool, name: 'throws' }]);
  f.streams[0].emit('call', { call_id: 'error', tool_name: 'throws', args: {}, deadline: Date.now() + 1000 }); await tick();
  assert.equal(f.results()[0].result.error.code, 'invalid_input'); assert.equal(JSON.stringify(f.messages).includes('private'), false);
  let resolve!: (result: string) => void;
  f.context.executeTool = () => new Promise<string>(done => { resolve = done; }); f.setTools([f.tool]);
  f.streams[0].emit('call', { call_id: 'lost', tool_name: 'query', args: {}, deadline: Date.now() + 1000 }); await tick();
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

test('empty, unsupported, polyfill, frame-only and failed discovery never register or open transport', async () => {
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
