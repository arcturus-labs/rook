import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relayWebMcpStream, sseEvents } from '../src/webmcp-stream.js';
const tick = () => new Promise(resolve => setImmediate(resolve));
function portFixture() {
  const messages = new Set<(message: any) => void>(), disconnects = new Set<() => void>();
  const sent: any[] = [];
  const port = {
    closed: false, sent,
    onMessage: { addListener: (fn: any) => messages.add(fn), removeListener: (fn: any) => messages.delete(fn) },
    onDisconnect: { addListener: (fn: any) => disconnects.add(fn), removeListener: (fn: any) => disconnects.delete(fn) },
    postMessage: (message: any) => sent.push(message),
    disconnect() { this.closed = true; for (const fn of [...disconnects]) fn(); },
    receive(message: any) { for (const fn of [...messages]) fn(message); },
  };
  return port;
}
test('bounded SSE parser handles split UTF-8, CRLF, multiple frames and ignores unknown events', async () => {
  const encoded = new TextEncoder().encode('event: ready\r\ndata: {}\r\n\r\nevent: other\ndata: ignored\n\nevent: call\ndata: {"value":"🍕"}\n\n');
  const body = new ReadableStream<Uint8Array>({ start(controller) { for (const byte of encoded) controller.enqueue(Uint8Array.of(byte)); controller.close(); } });
  const events = []; for await (const event of sseEvents(body)) events.push(event);
  assert.deepEqual(events, [{ event: 'ready', data: {} }, { event: 'call', data: { value: '🍕' } }]);
  for (const text of ['event: call\ndata: not-json\n\n', 'x'.repeat(2 * 1024 * 1024 + 1)]) {
    const bad = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode(text)); controller.close(); } });
    await assert.rejects(async () => { for await (const _ of sseEvents(bad)) {} });
  }
});
test('only an authorized document opens worker HTTP; forwards once and aborts on Port loss', async () => {
  const original = globalThis.fetch, requests: any[] = [];
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  globalThis.fetch = (async (url: string, options: RequestInit) => {
    requests.push({ url, options });
    return new Response(new ReadableStream<Uint8Array>({ start(value) { controller = value; } }), { headers: { 'content-type': 'text/event-stream' } });
  }) as any;
  const port = portFixture(), denied = portFixture();
  try {
    relayWebMcpStream(denied as any, async () => undefined);
    denied.receive({ type: 'open', environmentId: 'forged', token: 'forged' }); await tick();
    assert.equal(denied.closed, true); assert.equal(requests.length, 0);
    relayWebMcpStream(port as any, async () => ({ environmentId: 'web:approved.test', token: 'stored-token', port: 17665 }));
    port.receive({ type: 'open', environmentId: 'untrusted-destination', token: 'submitted' }); await tick();
    assert.equal(requests.length, 1);
    const url = new URL(requests[0].url);
    assert.equal(url.origin, 'http://127.0.0.1:17665'); assert.equal(url.pathname, '/rook/webmcp/events');
    assert.equal(url.searchParams.get('environment_id'), 'web:approved.test'); assert.equal(url.searchParams.get('document_token'), 'stored-token');
    controller.enqueue(new TextEncoder().encode('event: ready\ndata: {}\n\nevent: call\ndata: {"call_id":"once"}\n\n'));
    await tick(); assert.deepEqual(port.sent.map(event => event.event), ['ready', 'call']);
    port.receive({ type: 'ping' }); assert.equal(requests.length, 1, 'pings do not reopen/replay');
    port.disconnect(); await tick(); assert.equal(requests[0].options.signal.aborted, true);
    controller.close(); await tick(); assert.equal(port.sent.length, 2);
  } finally { port.disconnect(); denied.disconnect(); globalThis.fetch = original; }
});
test('worker stream rejects repeated opens and closes abandoned handshakes', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1000 });
  const port = portFixture();
  relayWebMcpStream(port as any, async () => undefined);
  t.mock.timers.tick(50_000); assert.equal(port.closed, true);
  const duplicate = portFixture();
  relayWebMcpStream(duplicate as any, async () => undefined);
  duplicate.receive({ type: 'open' }); duplicate.receive({ type: 'open' }); assert.equal(duplicate.closed, true);
  await tick();
});
test('connected stream closes if either the page pings or service heartbeats stop', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1000 });
  const original = globalThis.fetch;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  globalThis.fetch = (async (_url: string, options: RequestInit) => new Response(new ReadableStream<Uint8Array>({
    start(value) { controller = value; options.signal!.addEventListener('abort', () => controller.close(), { once: true }); },
  }), { headers: { 'content-type': 'text/event-stream' } })) as any;
  try {
    for (const missing of ['page', 'service']) {
      const port = portFixture();
      relayWebMcpStream(port as any, async () => ({ environmentId: 'web:approved.test', port: 17665, token: 'stored' }));
      port.receive({ type: 'open' }); await tick();
      for (let i = 0; i < 5; i++) {
        if (missing !== 'page') port.receive({ type: 'ping' });
        if (missing !== 'service') { controller.enqueue(new TextEncoder().encode('event: heartbeat\ndata: {}\n\n')); await tick(); }
        t.mock.timers.tick(10_000);
      }
      assert.equal(port.closed, true, missing + ' silence disconnects without replay');
      await tick();
    }
  } finally { globalThis.fetch = original; }
});
