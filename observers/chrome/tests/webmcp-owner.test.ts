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
  let stored: Record<string, unknown> = {}, allowed = true;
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
    scripting: { executeScript: async (input: any) => { injected.push(input); } },
  };
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, options: any) => { requests.push({ url, body: JSON.parse(options.body) }); return new Response(JSON.stringify({ document_token: 'secret' }), { status: 200 }); }) as any;
  try {
    let manager = new WebMcpOwners(async () => 17665, tab => tab.id === 5);
    await manager.reconcile();
    assert.deepEqual(injected.map(input => input.target), [{ tabId: 1, documentIds: ['doc-1'] }]);
    const sender = { id: 'extension', tab: tabs.get(1), frameId: 0, documentId: 'doc-1' };
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, { ...sender, documentId: 'old' }), undefined);
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, { ...sender, frameId: 1 }), undefined);
    assert.deepEqual(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), { token: 'secret' });
    manager = new WebMcpOwners(async () => 17665, tab => tab.id === 5);
    await manager.reconcile(); assert.equal(injected.at(-1).target.tabId, 1);
    for (const revision of [2, 1]) await manager.message({ type: 'webmcp-snapshot', environmentId: 'web:example.test/a', token: 'secret', revision, tools: [] }, sender);
    assert.equal(requests.filter(request => request.url.endsWith('/tools')).length, 1);
    tabs.delete(1); await manager.reconcile();
    assert.equal(injected.at(-1).target.tabId, 2);
    assert.ok(requests.some(request => request.url.endsWith('/release')));
    assert.equal(await manager.message({ type: 'webmcp-register', environmentId: 'web:example.test/a' }, sender), undefined);
    allowed = false; await manager.reconcile(); assert.deepEqual(stored.webMcpOwners, []);
  } finally { globalThis.fetch = original; }
});
