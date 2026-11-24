import { discoverWebMcpTools, installWebMcpBridge, stopWebMcpPage } from '../src/webmcp-page.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { electOwners, pageIdentity, WebMcpOwners, type Owner } from '../src/webmcp-owner.js';
test('normalized scheme/query/fragment variants share one owner; navigation/closure transfers by document', () => {
  assert.equal(pageIdentity('https://EXAMPLE.test/a/?q=1#x'), pageIdentity('http://example.test/a?q=2'));
  const first: Owner = { id: 'web:example.test/a', tabId: 1, documentId: 'first', port: 17665 };
  const duplicate = { ...first, tabId: 2, documentId: 'second' };
  assert.deepEqual(electOwners([first, duplicate], []), [first]);
  assert.deepEqual(electOwners([duplicate, first], [first]), [first]);
  assert.deepEqual(electOwners([duplicate], [first]), [duplicate]);
  assert.deepEqual(electOwners([{ ...first, documentId: 'new' }, duplicate], [first]), [{ ...first, documentId: 'new' }]);
});
test('owner manager injects only eligible documents, persists across worker wake, rejects stale senders and transfers', async () => {
  let stored: Record<string, unknown> = {}, allowed = true, toolAvailable = false;
  const tabs = new Map<number, any>([
    [1, { id: 1, url: 'https://example.test/a?q=1', status: 'complete', incognito: false }],
    [2, { id: 2, url: 'https://example.test/a#x', status: 'complete', incognito: false }],
    [3, { id: 3, url: 'https://private.test', status: 'complete', incognito: true }],
    [4, { id: 4, url: 'http://127.0.0.1:17665', status: 'complete', incognito: false }],
    [5, { id: 5, url: 'https://failed.test', status: 'complete', incognito: false }],
  ]);
  const injected: any[] = [], requests: any[] = [];
  (globalThis as any).chrome = {
    runtime: { id: 'extension' },
    storage: { session: { get: async () => structuredClone(stored), set: async (value: object) => { stored = structuredClone(value); } } },
    tabs: { query: async () => [...tabs.values()], get: async (id: number) => tabs.get(id) },
    permissions: { contains: async () => allowed },
    webNavigation: { getFrame: async ({ tabId }: any) => ({ url: tabs.get(tabId).url, documentId: `doc-${tabId}` }) },
    scripting: { executeScript: async (input: any) => {
      injected.push(input);
      const tabId = input.target.tabId;
      return [{ frameId: 0, documentId: `doc-${tabId}`, result: input.func === discoverWebMcpTools ? toolAvailable : { rook: input.func === stopWebMcpPage ? 'stopped' : 'started', hasNativeContext: true, identityMatches: true, topFrame: true } }];
    } },
  };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, options: any) => { requests.push({ url, body: JSON.parse(options.body) }); return new Response(JSON.stringify({ document_token: 'secret' }), { status: 200 }); }) as any;
  try {
    let manager = new WebMcpOwners(async () => 17665, tab => tab.id === 5);
    await manager.reconcile(); await settle();
    assert.equal(injected.filter(input => input.func !== discoverWebMcpTools && input.func !== installWebMcpBridge).length, 0, 'empty page gets only discovery');
    assert.equal(requests.length, 0, 'empty discovery makes no server request');
    toolAvailable = true;
    await manager.reconcile(); await settle();
    assert.deepEqual(injected.filter(input => input.func !== discoverWebMcpTools && input.func !== installWebMcpBridge).map(input => input.target), [{ tabId: 1, documentIds: ['doc-1'] }]);
    const sender = { id: 'extension', tab: tabs.get(1), frameId: 0, documentId: 'doc-1' };
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, { ...sender, documentId: 'old' }), undefined);
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, { ...sender, frameId: 1 }), undefined);
    assert.deepEqual(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), { token: 'secret' });
    manager = new WebMcpOwners(async () => 17665, tab => tab.id === 5);
    await manager.reconcile(); await settle(); assert.equal(injected.at(-1).target.tabId, 1);
    for (const revision of [2, 1]) await manager.message({ type: 'webmcp-diff', environmentId: 'web:example.test/a', token: 'secret', revision, added: [], updated: [], removed: [] }, sender);
    assert.equal(requests.filter(request => request.url.endsWith('/tools')).length, 1);
    tabs.delete(1); await manager.reconcile(); await settle();
    assert.equal(injected.at(-1).target.tabId, 2);
    assert.ok(requests.some(request => request.url.endsWith('/release')));
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), undefined);
    allowed = false; await manager.reconcile(); await settle(); assert.deepEqual(stored.webMcpOwners, []);
  } finally { globalThis.fetch = original; }
});
test('pending frozen injections and teardown do not block registration, snapshots or transfer', { timeout: 2000 }, async () => {
  let stored: Record<string, unknown> = {};
  const tabs = new Map<number, any>([
    [1, { id: 1, url: 'https://frozen.test', status: 'complete', incognito: false, frozen: true }],
    [2, { id: 2, url: 'https://pizza.test', status: 'complete', incognito: false }],
    [3, { id: 3, url: 'https://pizza.test', status: 'complete', incognito: false }],
  ]);
  const injected: any[] = [], requests: string[] = [];
  let resume!: (results: any[]) => void;
  (globalThis as any).chrome = {
    runtime: { id: 'extension' },
    storage: { session: { get: async () => structuredClone(stored), set: async (value: object) => { stored = structuredClone(value); } } },
    tabs: { query: async () => [...tabs.values()], get: async (id: number) => tabs.get(id) },
    permissions: { contains: async () => true },
    webNavigation: { getFrame: async ({ tabId }: any) => ({ url: tabs.get(tabId).url, documentId: `doc-${tabId}` }) },
    scripting: { executeScript: (input: any) => {
      injected.push(input);
      if (input.target.tabId === 1 && input.func === discoverWebMcpTools) return new Promise(resolve => { resume = resolve; });
      return Promise.resolve([{ frameId: 0, documentId: `doc-${input.target.tabId}`, result: input.func === discoverWebMcpTools ? true : { rook: 'started' } }]);
    } },
  };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => { requests.push(url); return new Response(JSON.stringify({ document_token: 'secret' }), { status: 200 }); }) as any;
  try {
    const manager = new WebMcpOwners(async () => 17665, () => false);
    await manager.reconcile(); await settle();
    assert.deepEqual(injected.filter(input => input.func !== installWebMcpBridge).map(input => input.target.tabId), [1, 2, 2]);
    const sender = { id: 'extension', tab: tabs.get(2), frameId: 0, documentId: 'doc-2' };
    assert.deepEqual(await manager.message({ type: 'webmcp-register', environmentId: 'web:pizza.test' }, sender), { token: 'secret' });
    assert.deepEqual(await manager.message({ type: 'webmcp-diff', environmentId: 'web:pizza.test', token: 'secret', revision: 1, added: [], updated: [], removed: [] }, sender), { ok: true });
    assert.ok(requests.some(url => url.endsWith('/tools')));
    await manager.reconcile(); await settle();
    assert.equal(injected.filter(input => input.target.tabId === 1 && input.func !== installWebMcpBridge).length, 1, 'pending injection is not duplicated');
    tabs.delete(1); tabs.delete(2);
    await manager.reconcile(); await settle();
    assert.ok(injected.some(input => input.target.tabId === 1 && input.func === stopWebMcpPage), 'pending frozen teardown is independent');
    assert.ok(injected.some(input => input.target.tabId === 3 && input.func !== stopWebMcpPage), 'ownership transfers');
    resume([{ frameId: 0, documentId: 'doc-1', result: true }]); await settle();
    assert.equal(injected.filter(input => input.target.tabId === 1 && input.func !== discoverWebMcpTools && input.func !== installWebMcpBridge && input.func !== stopWebMcpPage).length, 0, 'late discovery cannot start an unowned document');
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:pizza.test' }, sender), undefined);
  } finally { globalThis.fetch = original; }
});
test('worker relays tool results under its own credential and rejects forged, stale or malformed submissions', async () => {
  let stored: Record<string, unknown> = {}, resultStatus = 204, issued = 0;
  const tabs = new Map<number, any>([
    [1, { id: 1, url: 'https://example.test/a', status: 'complete', incognito: false }],
    [2, { id: 2, url: 'https://other.test', status: 'complete', incognito: false }],
  ]);
  const requests: { url: string; body: any }[] = [], logs: string[] = [];
  (globalThis as any).chrome = {
    runtime: { id: 'extension' },
    storage: { session: { get: async () => structuredClone(stored), set: async (value: object) => { stored = structuredClone(value); } } },
    tabs: { query: async () => [...tabs.values()], get: async (id: number) => tabs.get(id) },
    permissions: { contains: async () => true },
    webNavigation: { getFrame: async ({ tabId }: any) => ({ url: tabs.get(tabId).url, documentId: `doc-${tabId}` }) },
    scripting: { executeScript: async (input: any) => [{ frameId: 0, documentId: `doc-${input.target.tabId}`, result: input.func === discoverWebMcpTools ? true : { rook: 'started' } }] },
  };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const original = globalThis.fetch, originalInfo = console.info;
  globalThis.fetch = (async (url: string, options: any) => {
    const body = JSON.parse(options.body);
    requests.push({ url, body });
    if (url.endsWith('/result')) return new Response(null, { status: resultStatus });
    return new Response(JSON.stringify({ document_token: `secret-${++issued}` }), { status: 200 });
  }) as any;
  console.info = (line: string) => { logs.push(line); };
  try {
    const manager = new WebMcpOwners(async () => 17665, () => false);
    await manager.reconcile(); await settle();
    const sender = { id: 'extension', tab: tabs.get(1), frameId: 0, documentId: 'doc-1' };
    const relay = (message: object, from: object = sender) => manager.message({ type: 'webmcp-result', environmentId: 'web:example.test/a', ...message }, from as chrome.runtime.MessageSender);
    const result = { ok: true, value: '{"size":"large"}' };
    const submissions = () => requests.filter(request => request.url.endsWith('/result'));
    assert.equal(await relay({ token: 'secret-1', callId: 'call-1', result }), undefined, 'no relay before registration');
    assert.deepEqual(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), { token: 'secret-1' });
    assert.equal(await manager.message({ type: 'webmcp-events', environmentId: 'web:example.test/a', token: 'forged' }, sender), undefined);
    assert.equal(await manager.message({ type: 'webmcp-events', environmentId: 'web:example.test/a', token: 'secret-1' }, { ...sender, documentId: 'stale' }), undefined);
    assert.deepEqual(await manager.message({ type: 'webmcp-events', environmentId: 'web:example.test/a', token: 'secret-1', port: 7665 }, sender),
      { environmentId: 'web:example.test/a', token: 'secret-1', port: 17665 }, 'stream destination comes only from the validated owner');
    assert.deepEqual(await relay({ token: 'secret-1', callId: 'call-1', result }), { ok: true });
    assert.equal(submissions().length, 1);
    assert.equal(submissions()[0].url, 'http://127.0.0.1:17665/rook/webmcp/result');
    assert.deepEqual(submissions()[0].body, { call_id: 'call-1', document_token: 'secret-1', result });
    const error = { ok: false, error: { code: 'tool_error', message: 'The browser could not complete the tool execution.' } };
    assert.deepEqual(await relay({ token: 'secret-1', callId: 'call-2', result: error }), { ok: true });
    assert.deepEqual(submissions().at(-1)!.body.result, error, 'failed executions are delivered too');
    for (const forged of [{ token: 'forged', callId: 'call-3', result }, { token: 'secret-1', callId: '', result },
      { token: 'secret-1', callId: 'x'.repeat(129), result }, { token: 'secret-1', callId: 'call-3', result: 'done' },
      { token: 'secret-1', callId: 'call-3' }]) {
      assert.equal(await relay(forged), undefined, JSON.stringify(Object.keys(forged)));
    }
    assert.equal(await relay({ token: 'secret-1', callId: 'call-3', result }, { ...sender, documentId: 'doc-old' }), undefined, 'a replaced document cannot submit');
    assert.equal(await relay({ token: 'secret-1', callId: 'call-3', result }, { ...sender, frameId: 1 }), undefined, 'subframes cannot submit');
    assert.equal(await relay({ token: 'secret-1', callId: 'call-3', result }, { ...sender, id: 'other-extension' }), undefined, 'foreign senders cannot submit');
    assert.equal(await manager.message({ type: 'webmcp-result', environmentId: 'web:other.test', token: 'secret-1', callId: 'call-3', result }, sender as chrome.runtime.MessageSender), undefined, 'another environment cannot submit');
    assert.equal(submissions().length, 2, 'rejected submissions are never forwarded');
    assert.deepEqual(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), { token: 'secret-2' });
    assert.equal(await relay({ token: 'secret-1', callId: 'call-4', result }), undefined, 'a superseded credential is stale');
    resultStatus = 409;
    assert.deepEqual(await relay({ token: 'secret-2', callId: 'call-4', result }), { ok: false });
    assert.equal(submissions().length, 3, 'a refused submission is not retried');
    tabs.delete(1); await manager.reconcile(); await settle();
    assert.equal(await relay({ token: 'secret-2', callId: 'call-5', result }), undefined, 'a closed owner cannot submit');
    const diagnostics = logs.join('\n');
    assert.ok(diagnostics.includes('"outcome":"result_relayed"') && diagnostics.includes('"outcome":"result_http_error"'), diagnostics);
    assert.equal(diagnostics.includes('secret-1') || diagnostics.includes('secret-2') || diagnostics.includes('large') || diagnostics.includes('call-1'), false, 'diagnostics carry no credentials, results or call ids');
  } finally { globalThis.fetch = original; console.info = originalInfo; }
});
