import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { defaults } from '../src/core.js';
import { boundCache, probe, probeTimeoutMs } from '../src/discovery.js';
import { fixture } from './fixture.js';

test('parallel probes, credentials, hits/misses capability cache and fixed timeout', async () => {
  const seen: {url: string; credentials: RequestCredentials; redirect: RequestRedirect}[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    seen.push({ url: String(input), credentials: init?.credentials ?? 'same-origin', redirect: init?.redirect ?? 'follow' });
    return new Response(String(input).includes('/a/') ? 'artifact' : '', { status: String(input).includes('/a/') ? 200 : 404, headers: {'content-type':'text/plain'} });
  };
  const result = await probe(['https://test.local', 'https://test.local/a'], defaults, {}, fetcher);
  assert.deepEqual(seen.map(item => item.credentials), ['include', 'include']);
  assert.ok(seen.every(item => item.redirect === 'manual'));
  assert.equal(probeTimeoutMs, 5000);
  assert.equal(result.found.get('https://test.local/a')?.[0].text, 'artifact');
  assert.equal(Object.keys(result.cache).length, 2);
  await probe(['https://test.local', 'https://test.local/a'], defaults, result.cache, fetcher);
  assert.equal(seen.length, 2, 'hit and miss both cached');
  await probe(['https://test.local/a'], { ...defaults, credentials: false }, {}, fetcher);
  assert.equal(seen[2].credentials, 'omit');
});
test('per-probe timeout drops errors rather than caching', async () => {
  const result = await probe(['https://test.local'], defaults, {}, async () => { throw new Error('unreachable'); });
  assert.equal(result.found.size, 0);
  assert.equal(Object.keys(result.cache).length, 0);
});
test('cache evicts entries to leave session-storage headroom', () => {
  const cache = { 'https://test.local/a': { expires: Date.now() + 10000, capability: { type: 'llms_txt' as const, text: 'a'.repeat(500) } } };
  assert.deepEqual(boundCache(cache, 10), {});
});
test('accept text documents at exact location, reject HTML, redirects and 404', async () => {
  const site = await fixture();
  try {
    const levels = [site.base, site.base + '/html', site.base + '/redirect', site.base + '/project'];
    const result = await probe(levels, defaults, {});
    assert.deepEqual([...result.found.keys()], [site.base]);
    assert.equal(Object.keys(result.cache).length, 4);
    assert.equal(result.found.get(site.base)?.[0].text, '# Root fixture capability\n');
  } finally { await site.close(); }
});
test('full text body is sent despite previous size limit', async () => {
  const text = 'x'.repeat(262145);
  const result = await probe(['https://test.local'], defaults, {}, async () => new Response(text, {headers:{'content-type':'text/markdown'}}));
  assert.equal(result.found.get('https://test.local')?.[0].text.length, text.length);
});
