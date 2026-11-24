import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FastifyBaseLogger } from 'fastify';
import { buildApp } from '../app.js';
import { removeTestHome } from './cleanup.js';
import { WebMcpGateway, structureResult, type SseSink } from '../services/webmcp/gateway.js';
import { MaterializedFiles } from '../services/environment/files.js';
import type { Environments } from '../services/environment/index.js';
const logger = { info() {} } as unknown as FastifyBaseLogger;
class Sink implements SseSink {
  chunks: string[] = []; close = () => {}; ended = false;
  write(chunk: string) { this.chunks.push(chunk); return true; }
  end() { this.ended = true; this.close(); }
  on(_event: 'close', listener: () => void) { this.close = listener; }
  calls() { return this.chunks.filter(chunk => chunk.startsWith('event: call')).map(chunk => JSON.parse(chunk.split('data: ')[1]!)); }
}
function fixture(timeout = 1000, limit = 128) {
  const refreshed: string[] = [];
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-gateway-')));
  const files = new MaterializedFiles(home, 'http://127.0.0.1:17665');
  const gateway = new WebMcpGateway({ refreshPresence(id: string) { refreshed.push(id); }, ensureKnown() {} } as unknown as Environments, files, logger, 10, timeout, limit);
  const id = 'web:example.test/page', token = gateway.register(id)!, sink = new Sink();
  assert.equal(gateway.connect(id, token, sink), true);
  gateway.applyDiff(id, token, 1, ['query', 'fail', 'mutate', 'slow', 'other'].map(name => ({ name, description: name, registration_id: 'registration' })), [], [], logger);
  return { gateway, id, token, sink, refreshed, files, home };
}
test('native strings are best-effort parsed; structured tool errors remain errors', () => {
  assert.deepEqual(structureResult({ ok: true, value: '{"n":1}' }), { isError: false, content: { n: 1 } });
  assert.deepEqual(structureResult({ ok: true, value: 'opaque' }), { isError: false, content: 'opaque' });
  assert.equal(structureResult({ ok: true, value: '{"isError":true}' }).isError, true);
});
test('simultaneous calls correlate once, forged and duplicate results rejected; only success refreshes', async () => {
  const { gateway, id, token, sink, refreshed, home } = fixture();
  try {
    const first = gateway.callTool(id, 'query', { secret: 'argument' }, 'registration');
    const second = gateway.callTool(id, 'fail', {}, 'registration');
    const [a, b] = sink.calls();
    assert.notEqual(a.call_id, b.call_id);
    assert.equal(gateway.resolve(a.call_id, 'forged', { ok: true, value: '1' }), false);
    assert.equal(gateway.resolve(b.call_id, token, { ok: true, value: '{"isError":true}' }), true);
    assert.equal((await second).isError, true);
    assert.equal(gateway.resolve(a.call_id, token, { ok: true, value: '{"ok":1}' }), true);
    assert.deepEqual(await first, { isError: false, content: { ok: 1 } });
    assert.equal(gateway.resolve(a.call_id, token, { ok: true, value: '1' }), false);
    assert.deepEqual(refreshed, [id]);
  } finally { gateway.shutdown(); removeTestHome(home); }
});
test('ownership replacement, disconnect, shutdown and reconnect never replay pending calls', async () => {
  const { gateway, id, token, sink, refreshed, home } = fixture();
  const pending = gateway.callTool(id, 'mutate', {}, 'registration');
  const nextToken = gateway.register(id)!;
  assert.equal((await pending).isError, true); assert.equal(sink.ended, true);
  assert.equal(gateway.resolve(sink.calls()[0].call_id, token, { ok: true, value: '1' }), false);
  const next = new Sink(); gateway.connect(id, nextToken, next);
  assert.deepEqual(next.calls(), []);
  const disconnected = gateway.callTool(id, 'mutate', {}, 'registration'); next.close();
  assert.equal((await disconnected).isError, true);
  assert.equal((await gateway.callTool(id, 'query', {}, 'registration')).isError, true);
  const lastToken = gateway.register(id)!; gateway.connect(id, lastToken, new Sink());
  const shutdown = gateway.callTool(id, 'mutate', {}, 'registration'); gateway.shutdown();
  assert.equal((await shutdown).isError, true); assert.deepEqual(refreshed, []);
  removeTestHome(home);
});
test('deadlines, pending limits, token authentication and heartbeats do not refresh presence', async () => {
  const { gateway, id, token, sink, refreshed, home } = fixture(30, 1);
  try {
    assert.equal(gateway.connect(id, token, new Sink()), false);
    assert.equal(gateway.connect(id, 'forged', new Sink()), false);
    const pending = gateway.callTool(id, 'slow', {}, 'registration');
    assert.equal((await gateway.callTool(id, 'other', {}, 'registration')).isError, true);
    assert.match(JSON.stringify(await pending), /timeout.*rollback/);
    assert.equal(gateway.resolve(sink.calls()[0].call_id, token, { ok: true, value: '1' }), false);
    assert.ok(sink.chunks.some(chunk => chunk.includes('heartbeat')));
    assert.deepEqual(refreshed, []);
  } finally { gateway.shutdown(); removeTestHome(home); }
});
test('HTTP SSE registration/snapshot/result, expiry counters, privacy and browser-origin boundaries', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-transport-')));
  const app = buildApp({ home, port: 17665, logLevel: 'info', environmentActivationTtlSeconds: 1 });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}/rook/webmcp`;
  const id = 'web:fixture.test/project', secret = 'PRIVATE_WEBMCP_SENTINEL';
  const post = (path: string, body: object, method = 'POST', headers: Record<string, string> = {}) => fetch(base + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    for (const path of ['/call-tool', '/register', '/release']) {
      const response = await post(path, {}, 'POST', { origin: 'https://evil.test' });
      assert.equal(response.status, 403); assert.equal(response.headers.get('access-control-allow-origin'), null);
    }
    assert.equal((await post('/call-tool', {}, 'POST', { origin: 'null' })).status, 403);
    const rebound = await app.inject({ method: 'POST', url: '/rook/webmcp/register', headers: { host: 'evil.test' }, payload: { environment_id: id } });
    assert.equal(rebound.statusCode, 403);
    assert.equal((await fetch(base + '/events?environment_id=' + encodeURIComponent(id) + '&document_token=forged')).status, 409);
    let token = (await (await post('/register', { environment_id: id })).json()).document_token;
    const events = await fetch(base + '/events?environment_id=' + encodeURIComponent(id) + '&document_token=' + token);
    assert.equal(events.headers.get('access-control-allow-origin'), '*');
    reader = events.body!.getReader();
    let buffer = '';
    async function event(name: string) {
      while (true) {
        const match = buffer.match(new RegExp(`event: ${name}\\ndata: ([^\\n]+)\\n\\n`));
        if (match) { buffer = buffer.slice(buffer.indexOf(match[0]) + match[0].length); return JSON.parse(match[1]!); }
        const { value, done } = await reader!.read(); if (done) throw new Error('SSE ended'); buffer += new TextDecoder().decode(value);
      }
    }
    await event('ready');
    const diff = { environment_id: id, document_token: token, revision: 1, added: [{ name: 'echo', description: secret, registration_id: 'registration' }] };
    assert.equal((await post('/tools', diff, 'PUT')).status, 204);
    assert.equal((await post('/tools', { ...diff, revision: 2, document_token: 'forged' }, 'PUT')).status, 409);
    assert.equal((await post('/tools', { ...diff, revision: 1 }, 'PUT')).status, 409, 'stale revision is rejected, not reapplied');
    assert.equal((await post('/tools', { ...diff, revision: 5 }, 'PUT')).status, 409, 'a revision gap is rejected, never partially applied');
    assert.equal((await fetch(base + '/events?environment_id=' + encodeURIComponent(id) + '&document_token=' + token)).status, 409, 'the gap released the owner session');
    token = (await (await post('/register', { environment_id: id })).json()).document_token;
    const resumed = await fetch(base + '/events?environment_id=' + encodeURIComponent(id) + '&document_token=' + token);
    reader = resumed.body!.getReader(); buffer = '';
    await event('ready');
    assert.equal((await post('/tools', { ...diff, document_token: token, revision: 1 }, 'PUT')).status, 204);
    const db = new DatabaseSync(join(home, 'rook.sqlite'));
    const state = () => db.prepare('SELECT last_activated_at AS time, activation_session_count AS count FROM environments WHERE environment_id = ?').get(id)!;
    assert.equal(state().time, null);
    async function call(value: string) {
      const pending = post('/call-tool', { environment_id: id, tool_name: 'echo', registration_id: 'registration', args: { secret } });
      const dispatch = await event('call');
      const result = { call_id: dispatch.call_id, document_token: token, result: { ok: true, value } };
      assert.equal((await post('/result', { ...result, document_token: 'wrong' })).status, 409);
      assert.equal((await post('/result', result)).status, 204);
      assert.equal((await post('/result', result)).status, 409);
      const response = await pending;
      return { status: response.status, body: await response.json() };
    }
    const ok = await call(JSON.stringify({ secret }));
    assert.equal(ok.status, 200);
    assert.equal(ok.body.isError, false);
    assert.equal(state().count, 1);
    const first = state().time;
    const failed = await call('{"isError":true}');
    assert.equal(failed.status, 500);
    assert.equal(failed.body.isError, true);
    assert.equal(failed.body.content.code, 'tool_error');
    assert.equal(failed.body.content.httpStatus, 500);
    assert.equal(failed.body.content.retryable, false);
    assert.equal(state().time, first);
    await new Promise(resolve => setTimeout(resolve, 2100));
    // Outside the activity window the environment is unlisted but still readable and callable,
    // and a successful call starts a new session.
    assert.deepEqual(await (await fetch(base.replace('/webmcp', '/environments'))).json(), []);
    const outside = await (await fetch(`${base.replace('/webmcp', '/environments')}/detail?environment_id=${encodeURIComponent(id)}`)).json();
    assert.equal(outside.last_activated_at, first);
    assert.equal(outside.capabilities.length, 1);
    const revived = await call('1');
    assert.equal(revived.status, 200);
    assert.equal(revived.body.isError, false); assert.equal(state().count, 2);
    assert.deepEqual((await (await fetch(base.replace('/webmcp', '/environments'))).json()).map((row: { environment_id: string }) => row.environment_id), [id]);
    assert.equal((await post('/tools', { environment_id: id, document_token: token, revision: 2, removed: ['echo'] }, 'PUT')).status, 204);
    db.close();
    await reader.cancel(); reader = undefined;
  } finally {
    await reader?.cancel(); await app.close();
    const logs = readdirSync(join(home, 'logs')).map(name => readFileSync(join(home, 'logs', name), 'utf8')).join('');
    assert.equal(logs.includes(secret), false);
    removeTestHome(home);
  }
});
test('mapped call-tool statuses: server transport 503/404, page execution 500, malformed 400', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'rook-webmcp-status-')));
  const app = buildApp({ home, port: 17665, logLevel: 'silent' });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}/rook/webmcp`;
  const id = 'web:fixture.test/page';
  const post = (path: string, body: object) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const closed = await (await post('/call-tool', { environment_id: id, tool_name: 'echo', registration_id: 'registration', args: {} })).json();
    assert.equal(closed.content.code, 'page_unavailable');
    assert.equal(closed.content.httpStatus, 503);
    assert.equal(closed.content.retryable, true);
    const bad = await app.inject({ method: 'POST', url: '/rook/webmcp/call-tool', headers: { origin: 'https://evil.test' }, payload: { environment_id: id, tool_name: 'echo', registration_id: 'registration', args: {} } });
    assert.equal(bad.statusCode, 403);
    const malformed = await fetch(base + '/call-tool', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: id }) });
    assert.equal(malformed.status, 400);
    const first = await (await post('/register', { environment_id: id })).json();
    const token = first.document_token;
    const events = await fetch(`${base}/events?environment_id=${encodeURIComponent(id)}&document_token=${token}`);
    const reader = events.body!.getReader();
    let buffer = '';
    const dispatchCall = async () => {
      while (true) {
        const match = buffer.match(/event: call\ndata: ([^\n]+)\n\n/);
        if (match) { buffer = buffer.slice(buffer.indexOf(match[0]) + match[0].length); return JSON.parse(match[1]!); }
        const { value, done } = await reader.read(); if (done) throw new Error('SSE ended'); buffer += new TextDecoder().decode(value);
      }
    };
    while (true) {
      const { value, done } = await reader.read(); if (done) throw new Error('SSE ended'); buffer += new TextDecoder().decode(value);
      if (buffer.includes('event: ready')) break;
    }
    const absent = await post('/call-tool', { environment_id: id, tool_name: 'gone', registration_id: 'old', args: {} });
    assert.equal(absent.status, 404);
    const absentBody = await absent.json();
    assert.equal(absentBody.content.code, 'tool_unavailable');
    assert.equal(absentBody.content.retryable, false);
    await reader.cancel();
  } finally { await app.close(); removeTestHome(home); }
});
test('registration capacity and dispatch backpressure bound resources and release capacity', async () => {
  const { gateway, id, sink, refreshed, home } = fixture();
  try {
    for (let i = 0; i < 255; i++) assert.ok(gateway.register(`web:tab-${i}.test`));
    assert.equal(gateway.register('web:overflow.test'), undefined);
    sink.write = () => false;
    assert.equal((await gateway.callTool(id, 'mutate', {}, 'registration')).isError, true);
    assert.ok(gateway.register('web:overflow.test'));
    assert.deepEqual(refreshed, []);
  } finally { gateway.shutdown(); removeTestHome(home); }
});
test('exact registration IDs reject absent and same-name stale invocations without dispatch', async () => {
  const { gateway, id, token, sink, home } = fixture();
  try {
    assert.equal((await gateway.callTool(id, 'query', {})).isError, true);
    assert.equal((await gateway.callTool(id, 'query', {}, 'old')).isError, true);
    assert.equal(sink.calls().length, 0);
    gateway.applyDiff(id, token, 2, [], [{ name: 'query', description: 'same name', registration_id: 'replacement' }], [], logger);
    assert.equal((await gateway.callTool(id, 'query', {}, 'registration')).isError, true);
    assert.equal(sink.calls().length, 0);
    const call = gateway.callTool(id, 'query', {}, 'replacement');
    const dispatch = sink.calls()[0];
    assert.equal(dispatch.registration_id, 'replacement');
    gateway.resolve(dispatch.call_id, token, { ok: true, value: 'true' });
    assert.equal((await call).isError, false);
  } finally { gateway.shutdown(); removeTestHome(home); }
});
