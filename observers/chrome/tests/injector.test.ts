import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installPackage } from '../src/injectable-page.js';
import { WEBMCP_POLYFILL_SOURCE } from '../src/webmcp-polyfill-source.js';

const lines: string[] = [];
console.info = (line: string) => { lines.push(line); };
const calls: any[] = [];
let outcome: (input: any) => Promise<any[]> = async () => [];
let frame: any = { documentId: 'doc-1', url: 'https://site.test/a', errorOccurred: false };
(globalThis as any).chrome = {
  webNavigation: { getFrame: async () => frame },
  scripting: { executeScript: (input: any) => { calls.push(input); return outcome(input); } },
  runtime: { id: 'rook' },
};
const { injectActivated } = await import('../src/injector.js');
const tab = { id: 7, url: 'https://site.test/a?q=secret', status: 'complete' } as chrome.tabs.Tab;
const item = { name: 'pkg', store: 'store', type: 'webmcp', hash: 'h', script: 'SECRET-SCRIPT' };
const logged = () => lines.map(line => JSON.parse(line)).filter(line => line.operation === 'injectable.install');

test('each valid injection runs in the main world of the activated document with its package only', async () => {
  lines.length = 0; calls.length = 0;
  outcome = async () => [{ documentId: 'doc-1', result: [{ outcome: 'retry', attempt: 1, category: 'script_error', delayMs: 1000 }, { outcome: 'installed', attempt: 2 }] }];
  assert.equal(await injectActivated(tab, { injections: [item, { ...item, type: 'unknown', name: 'other' }, { name: 'bad' }] }), true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].target, { tabId: 7, documentIds: ['doc-1'] });
  assert.equal(calls[0].world, 'MAIN');
  assert.equal(calls[0].func, installPackage);
  assert.deepEqual(calls[0].args, [{ name: 'pkg', store: 'store', hash: 'h', script: 'SECRET-SCRIPT' }, WEBMCP_POLYFILL_SOURCE]);
  assert.deepEqual(logged(), [
    { component: 'rook.chrome', operation: 'injectable.install', outcome: 'retry', package: 'pkg', store: 'store', attempt: 1, category: 'script_error', delayMs: 1000 },
    { component: 'rook.chrome', operation: 'injectable.install', outcome: 'installed', package: 'pkg', store: 'store', attempt: 2 }]);
});

test('logs never carry page URLs, script text or environment ids', async () => {
  const text = lines.join('\n');
  assert.doesNotMatch(text, /site\.test|secret|SECRET|web:/);
});

test('no injections, a malformed response or an unknown tab does nothing', async () => {
  calls.length = 0;
  for (const response of [{ injections: [] }, {}, undefined, null, 'x', { injections: 'x' }]) await injectActivated(tab, response);
  await injectActivated({ ...tab, id: undefined } as chrome.tabs.Tab, { injections: [item] });
  assert.equal(calls.length, 0);
});

test('a document that moved on, an errored frame or a failed execution is logged and never throws', async () => {
  for (const next of [{ documentId: 'doc-2', url: 'https://other.test/x', errorOccurred: false }, { documentId: 'doc-2', url: 'https://site.test/a', errorOccurred: true }, null]) {
    lines.length = 0; calls.length = 0; frame = next;
    await injectActivated(tab, { injections: [item] });
    assert.equal(calls.length, 0);
    assert.deepEqual(logged().map(line => [line.outcome, line.category]), [['skipped', 'not_ready']]);
  }
  frame = { documentId: 'doc-1', url: 'https://site.test/a', errorOccurred: false };
  lines.length = 0;
  outcome = async () => { throw new Error('Frame was removed'); };
  await injectActivated(tab, { injections: [item] });
  assert.deepEqual(logged().map(line => [line.outcome, line.category]), [['skipped', 'not_ready']]);
});
