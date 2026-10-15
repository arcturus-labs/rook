import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { probe, probeLevel, probeTimeoutMs, probes } from '../src/discovery.js';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { fixture } from './fixture.js';
import { indexDocument, skillDocument, skillEntry } from './skills.js';

test('single level probes include credentials and use a fixed timeout', async () => {
  const seen: {url: string; credentials: RequestCredentials; redirect: RequestRedirect}[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    seen.push({ url: String(input), credentials: init?.credentials ?? 'same-origin', redirect: init?.redirect ?? 'follow' });
    return new Response(String(input).includes('/a/llms.txt') ? 'artifact' : '', { status: String(input).includes('/a/llms.txt') ? 200 : 404, headers: {'content-type':'text/plain'} });
  };
  const hit = await probeLevel('https://test.local/a', fetcher);
  assert.deepEqual(hit, [{ type: 'llms_txt', text: 'artifact' }]);
  assert.equal((await probeLevel('https://test.local', fetcher)).length, 0);
  // Every level asks each probe module for its own published location.
  assert.deepEqual(seen.map(item => item.url), ['https://test.local/a/llms.txt', 'https://test.local/a/' + agentSkillsPath,
    'https://test.local/llms.txt', 'https://test.local/' + agentSkillsPath]);
  assert.ok(seen.every(item => item.credentials === 'include'));
  assert.ok(seen.every(item => item.redirect === 'manual'));
  assert.equal(probeTimeoutMs, 5000);
});
test('probe errors yield no capabilities instead of throwing', async () => {
  assert.deepEqual(await probeLevel('https://test.local', async () => { throw new Error('unreachable'); }), []);
});
test('probe fetches every level independently without caching', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; return new Response('artifact', { headers: {'content-type':'text/plain'} }); };
  await probe(['https://test.local', 'https://test.local/a'], fetcher);
  await probe(['https://test.local', 'https://test.local/a'], fetcher);
  assert.equal(calls, 2 * 2 * probes.length);
});
test('llms.txt and agent skills are separate modules under one shared traversal', async () => {
  assert.deepEqual(probes.map(module => module.event), ['probe.llms_txt', 'probe.agent_skills']);
  const alpha = skillDocument('alpha');
  const index = indexDocument([skillEntry('alpha', 'alpha.md', alpha)]);
  const served: Record<string, Response> = {
    'https://test.local/llms.txt': new Response('root document', { headers: { 'content-type': 'text/plain' } }),
    ['https://test.local/a/' + agentSkillsPath]: new Response(index, { headers: { 'content-type': 'application/json' } }),
    'https://test.local/a/.well-known/agent-skills/alpha.md': new Response(alpha, { headers: { 'content-type': 'text/markdown' } }),
  };
  const fetcher: typeof fetch = async input => served[String(input)]?.clone() ?? new Response('', { status: 404 });
  const found = await probe(['https://test.local', 'https://test.local/a'], fetcher);
  // Each convention attaches to the level that published it, and neither level copies the other.
  assert.deepEqual(found.get('https://test.local'), [{ type: 'llms_txt', text: 'root document' }]);
  assert.deepEqual(found.get('https://test.local/a'), [{ type: 'skill', files: { 'SKILL.md': alpha } }]);
});
test('one probe module failing or stalling never discards another module at the same level', async () => {
  const alpha = skillDocument('alpha');
  const index = indexDocument([skillEntry('alpha', 'alpha.md', alpha)]);
  const broken: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/llms.txt')) throw new Error('llms unreachable');
    if (url.endsWith(agentSkillsPath)) return new Response(index, { headers: { 'content-type': 'application/json' } });
    return new Response(alpha, { headers: { 'content-type': 'text/markdown' } });
  };
  assert.deepEqual(await probeLevel('https://test.local', broken), [{ type: 'skill', files: { 'SKILL.md': alpha } }]);
  // A module that rejects outside its own handling is isolated too.
  const thrower = { event: 'probe.broken', run: async () => { throw new Error('module defect'); } };
  probes.push(thrower);
  try {
    const events: string[] = [];
    const capabilities = await probeLevel('https://test.local', async () => new Response('root document', { headers: { 'content-type': 'text/plain' } }),
      (event, outcome) => events.push(`${event}:${outcome}`));
    assert.deepEqual(capabilities, [{ type: 'llms_txt', text: 'root document' }]);
    assert.ok(events.includes('probe.broken:error'));
  } finally { probes.splice(probes.indexOf(thrower), 1); }
});
test('accept text documents at exact location, reject HTML, redirects and 404', async () => {
  const site = await fixture();
  try {
    const levels = [site.base, site.base + '/html', site.base + '/redirect', site.base + '/project'];
    const result = await probe(levels);
    assert.deepEqual([...result.keys()], [site.base]);
    assert.equal(result.get(site.base)?.[0].text, '# Root fixture capability\n');
  } finally { await site.close(); }
});
test('full text body is sent despite previous size limit', async () => {
  const text = 'x'.repeat(262145);
  const result = await probe(['https://test.local'], async () => new Response(text, {headers:{'content-type':'text/markdown'}}));
  assert.equal(result.get('https://test.local')?.[0].text.length, text.length);
});
test('no discovery cache remains', async () => {
  const source = await import('node:fs/promises').then(fs => fs.readFile(new URL('../src/discovery.ts', import.meta.url), 'utf8'));
  assert.equal(/capabilityCacheTtl/.test(source), false);
  assert.equal(/expires/.test(source), false);
});
