import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { defaults } from '../src/core.js';
import { probe, probeLevel, probeTimeoutMs } from '../src/discovery.js';
import { fixture } from './fixture.js';

test('single level probes include credentials and use a fixed timeout', async () => {
  const seen: {url: string; credentials: RequestCredentials; redirect: RequestRedirect}[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    seen.push({ url: String(input), credentials: init?.credentials ?? 'same-origin', redirect: init?.redirect ?? 'follow' });
    return new Response(String(input).includes('/a/llms.txt') ? 'artifact' : '', { status: String(input).includes('/a/llms.txt') ? 200 : 404, headers: {'content-type':'text/plain'} });
  };
  const hit = await probeLevel('https://test.local/a', defaults, fetcher);
  assert.equal(hit[0]?.text, 'artifact');
  assert.equal((await probeLevel('https://test.local', defaults, fetcher)).length, 0);
  assert.deepEqual(seen.map(item => item.credentials), ['include', 'include']);
  assert.ok(seen.every(item => item.redirect === 'manual'));
  assert.equal(probeTimeoutMs, 5000);
});
test('probe errors yield no capabilities instead of throwing', async () => {
  assert.deepEqual(await probeLevel('https://test.local', defaults, async () => { throw new Error('unreachable'); }), []);
});
test('probe fetches every level independently without caching', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; return new Response('artifact', { headers: {'content-type':'text/plain'} }); };
  await probe(['https://test.local', 'https://test.local/a'], defaults, fetcher);
  await probe(['https://test.local', 'https://test.local/a'], defaults, fetcher);
  assert.equal(calls, 4);
});
test('accept text documents at exact location, reject HTML, redirects and 404', async () => {
  const site = await fixture();
  try {
    const levels = [site.base, site.base + '/html', site.base + '/redirect', site.base + '/project'];
    const result = await probe(levels, defaults);
    assert.deepEqual([...result.keys()], [site.base]);
    assert.equal(result.get(site.base)?.[0].text, '# Root fixture capability\n');
  } finally { await site.close(); }
});
test('full text body is sent despite previous size limit', async () => {
  const text = 'x'.repeat(262145);
  const result = await probe(['https://test.local'], defaults, async () => new Response(text, {headers:{'content-type':'text/markdown'}}));
  assert.equal(result.get('https://test.local')?.[0].text.length, text.length);
});
test('no discovery cache remains', async () => {
  const source = await import('node:fs/promises').then(fs => fs.readFile(new URL('../src/discovery.ts', import.meta.url), 'utf8'));
  assert.equal(/capabilityCacheTtl/.test(source), false);
  assert.equal(/expires/.test(source), false);
});
