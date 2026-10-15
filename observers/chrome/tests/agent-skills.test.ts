import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { agentSkillsProbe, maxConcurrentDownloads, maxIndexBytes, maxSkillBytes, maxSkillTotalBytes, skillFrontmatterName } from '../src/agent-skills.js';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { probeBudgetMs, probeContext, type ProbeOptions } from '../src/fetching.js';
import { skillData } from '../../../service/services/artifact/validation.js';
import { digestOf, indexDocument, skillDocument, skillEntry } from './skills.js';

const level = 'https://example.org/project';
const indexUrl = level + '/' + agentSkillsPath;
const base = 'https://example.org/project/.well-known/agent-skills/';
const json = (body: string) => new Response(body, { headers: { 'content-type': 'application/json' } });
const markdown = (body: string | Uint8Array) => new Response(body, { headers: { 'content-type': 'text/markdown' } });

interface Served { index?: string | Response; artifacts?: Record<string, string | Uint8Array | Response> }
function site(served: Served) {
  const requests: { url: string; credentials: RequestCredentials; redirect: RequestRedirect }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, credentials: init?.credentials ?? 'same-origin', redirect: init?.redirect ?? 'follow' });
    if (url === indexUrl) {
      if (served.index === undefined) return new Response('', { status: 404 });
      return typeof served.index === 'string' ? json(served.index) : served.index.clone();
    }
    const artifact = served.artifacts?.[url];
    if (artifact === undefined) return new Response('', { status: 404 });
    return artifact instanceof Response ? artifact.clone() : markdown(artifact);
  };
  return { requests, fetcher };
}
const logged: string[] = [];
async function discover(served: Served, options: ProbeOptions = {}) {
  const { fetcher, requests } = site(served);
  logged.length = 0;
  const capabilities = await agentSkillsProbe.run(level, probeContext(fetcher, (event, outcome) => logged.push(`${event}:${outcome}`), { servicePort: 7665, ...options }));
  return { capabilities, requests, logged: [...logged] };
}
const skillFiles = (capability: unknown) => (capability as { files: Record<string, string> }).files;

test('a published index becomes ordinary skill capabilities the environment API accepts', async () => {
  const alpha = skillDocument('alpha');
  const beta = skillDocument('beta', 'Second skill body.');
  const { capabilities, requests } = await discover({
    index: indexDocument([skillEntry('alpha', 'alpha.md', alpha), skillEntry('beta', 'nested/beta.md', beta)]),
    artifacts: { [base + 'alpha.md']: alpha, [base + 'nested/beta.md']: beta },
  });
  assert.deepEqual(capabilities, [{ type: 'skill', files: { 'SKILL.md': alpha } }, { type: 'skill', files: { 'SKILL.md': beta } }]);
  // The service must accept exactly what the probe reports, or the level's whole activation would fail.
  assert.deepEqual(capabilities.map(capability => skillData(skillFiles(capability)).name), ['alpha', 'beta']);
  assert.equal(requests[0]!.url, indexUrl);
  assert.ok(requests.every(request => request.redirect === 'manual'));
  assert.ok(requests.every(request => request.credentials === 'include'));
});
test('an unusable, unsupported, redirected, HTML or missing index discovers nothing', async () => {
  for (const index of [undefined, 'not json', indexDocument([], 'https://schemas.agentskills.io/discovery/0.1.0/schema.json'),
    new Response(indexDocument([]), { headers: { 'content-type': 'text/html' } }),
    new Response(indexDocument([]), { headers: { 'content-type': 'text/plain' } }),
    new Response(indexDocument([]), { status: 500, headers: { 'content-type': 'application/json' } })]) {
    const { capabilities } = await discover({ index });
    assert.deepEqual(capabilities, []);
  }
  const redirected = await discover({ index: new Response(indexDocument([]), { status: 302, headers: { location: '/elsewhere' } }) });
  assert.deepEqual(redirected.capabilities, []);
  const thrown = await agentSkillsProbe.run(level, probeContext(async () => { throw new Error('offline'); }, () => {}, {}));
  assert.deepEqual(thrown, []);
});
test('SHA-256 of the raw bytes is verified before decoding, including BOM and non-ASCII bytes', async () => {
  const text = skillDocument('alpha', 'Unicode body — ✓ emoji 🚀.');
  const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(text)]);
  // The digest covers the served bytes, so it is the BOM-prefixed hash, never the decoded text's.
  const entry = { ...skillEntry('alpha', 'alpha.md', withBom) };
  assert.notEqual(entry.digest, digestOf(text));
  const { capabilities } = await discover({ index: indexDocument([entry]), artifacts: { [base + 'alpha.md']: withBom } });
  // The BOM is removed only after verification, so the service receives a clean document.
  assert.deepEqual(capabilities, [{ type: 'skill', files: { 'SKILL.md': text } }]);
  assert.equal(skillData(skillFiles(capabilities[0])).name, 'alpha');
  // A digest taken over the decoded text instead of the raw bytes must not be accepted.
  const wrong = await discover({ index: indexDocument([{ ...entry, digest: digestOf(text) }]), artifacts: { [base + 'alpha.md']: withBom } });
  assert.deepEqual(wrong.capabilities, []);
});
test('missing, malformed and mismatching digests are rejected rather than accepted unverified', async () => {
  const alpha = skillDocument('alpha');
  const good = skillEntry('alpha', 'alpha.md', alpha);
  for (const digest of [undefined, '', 'sha256:' + 'a'.repeat(64), digestOf(skillDocument('alpha', 'tampered')),
    good.digest.toUpperCase(), good.digest.slice(0, -1), 'md5:' + 'a'.repeat(32)]) {
    const { capabilities } = await discover({ index: indexDocument([{ ...good, digest }]), artifacts: { [base + 'alpha.md']: alpha } });
    assert.deepEqual(capabilities, [], String(digest));
  }
  const tampered = await discover({ index: indexDocument([good]), artifacts: { [base + 'alpha.md']: skillDocument('alpha', 'tampered') } });
  assert.deepEqual(tampered.capabilities, []);
  assert.ok(tampered.logged.includes('probe.agent_skills:digest_mismatch'));
});
test('one unusable artifact never discards the valid skills of the same index', async () => {
  const alpha = skillDocument('alpha');
  const omega = skillDocument('omega');
  const htmlFallback = new Response('<!doctype html><title>Sign in</title>', { headers: { 'content-type': 'text/html' } });
  const broken: Record<string, string | Uint8Array | Response> = {
    missing: 'not served',
    html: htmlFallback,
    redirect: new Response('', { status: 302, headers: { location: '/login' } }),
    unauthorized: new Response(skillDocument('bad'), { status: 403, headers: { 'content-type': 'text/markdown' } }),
    noFrontmatter: '# No frontmatter here\n',
    emptyFrontmatter: '---\n---\nbody\n',
    invalidYaml: '---\nname: alpha\n  nested: oops\n---\nbody\n',
    duplicateKeys: '---\nname: bad\nname: bad\n---\nbody\n',
    reservedName: skillDocument('personal'),
    invalidName: '---\nname: Bad_Name\n---\nbody\n',
    numericName: '---\nname: 123\n---\nbody\n',
    nameMismatch: skillDocument('something-else'),
    invalidUtf8: new Uint8Array([0x2d, 0x2d, 0x2d, 0x0a, 0xff, 0xfe, 0x0a, 0x2d, 0x2d, 0x2d, 0x0a]),
  };
  for (const [label, body] of Object.entries(broken)) {
    const entryName = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const bad = skillEntry(entryName, `${entryName}.md`, body instanceof Response ? 'x' : body);
    const { capabilities } = await discover({
      index: indexDocument([bad, skillEntry('alpha', 'alpha.md', alpha), skillEntry('omega', 'omega.md', omega)]),
      artifacts: { ...(label === 'missing' ? {} : { [base + `${entryName}.md`]: body }), [base + 'alpha.md']: alpha, [base + 'omega.md']: omega },
    });
    assert.deepEqual(capabilities.map(capability => skillData(skillFiles(capability)).name), ['alpha', 'omega'], label);
  }
});
test('an archive entry is downloaded, and unusable archive bytes drop only that entry', async () => {
  const alpha = skillDocument('alpha');
  const { capabilities, requests, logged } = await discover({
    index: indexDocument([skillEntry('zipped', 'zipped.zip', 'archive bytes', 'archive'), skillEntry('alpha', 'alpha.md', alpha)]),
    artifacts: { [base + 'zipped.zip']: 'archive bytes', [base + 'alpha.md']: alpha },
  });
  assert.deepEqual(capabilities, [{ type: 'skill', files: { 'SKILL.md': alpha } }]);
  assert.deepEqual(requests.map(request => request.url).sort(), [indexUrl, base + 'alpha.md', base + 'zipped.zip'].sort());
  assert.ok(logged.includes('probe.agent_skills:archive_unsupported'));
});
test('cross-origin artifacts need an explicit host grant and are fetched without credentials', async () => {
  const alpha = skillDocument('alpha');
  const url = 'https://cdn.example.net/alpha.md';
  const served = { index: indexDocument([skillEntry('alpha', url, alpha)]), artifacts: { [url]: alpha } };
  const denied = await discover(served);
  assert.deepEqual(denied.capabilities, []);
  assert.deepEqual(denied.requests.map(request => request.url), [indexUrl]);
  assert.ok(denied.logged.includes('probe.agent_skills:artifact_blocked'));
  const asked: string[] = [];
  const granted = await discover(served, { permitted: async origin => { asked.push(origin); return true; } });
  assert.deepEqual(granted.capabilities, [{ type: 'skill', files: { 'SKILL.md': alpha } }]);
  assert.deepEqual(asked, ['https://cdn.example.net']);
  assert.deepEqual(granted.requests.map(request => `${request.url} ${request.credentials}`), [`${indexUrl} include`, `${url} omit`]);
});
test('a published index can never point discovery at the Rook service itself', async () => {
  const alpha = skillDocument('alpha');
  const serviceUrl = 'http://127.0.0.1:17665/alpha.md';
  const localIndex = 'http://127.0.0.1:8123/' + agentSkillsPath;
  const fetcher: typeof fetch = async input => String(input) === localIndex
    ? json(indexDocument([skillEntry('alpha', serviceUrl, alpha)]))
    : markdown(alpha);
  const requested: string[] = [];
  const capabilities = await agentSkillsProbe.run('http://127.0.0.1:8123', probeContext(async (input, init) => { requested.push(String(input)); return fetcher(input, init); },
    (event, outcome) => logged.push(`${event}:${outcome}`), { servicePort: 17665, permitted: async () => true }));
  assert.deepEqual(capabilities, []);
  assert.deepEqual(requested, [localIndex]);
});
test('index, artifact and per-level byte budgets are bounded and cannot suppress smaller skills', async () => {
  assert.equal(maxIndexBytes, 262_144);
  assert.equal(maxSkillBytes, 65_536);
  assert.equal(maxSkillTotalBytes, 262_144);
  const alpha = skillDocument('alpha');
  const huge = skillDocument('huge', 'x'.repeat(maxSkillBytes));
  const oversize = await discover({
    index: indexDocument([skillEntry('huge', 'huge.md', huge), skillEntry('alpha', 'alpha.md', alpha)]),
    artifacts: { [base + 'huge.md']: huge, [base + 'alpha.md']: alpha },
  });
  assert.deepEqual(oversize.capabilities, [{ type: 'skill', files: { 'SKILL.md': alpha } }]);
  assert.ok(oversize.logged.includes('probe.agent_skills:oversized'));
  // A declared oversize index is rejected without reading its body.
  const bigIndex = await discover({ index: new Response(indexDocument([]), { headers: { 'content-type': 'application/json', 'content-length': String(maxIndexBytes + 1) } }) });
  assert.deepEqual(bigIndex.capabilities, []);
  // Entries are kept in index order until the per-level total is exhausted.
  const padded = (name: string) => skillDocument(name, 'x'.repeat(60_000));
  const names = ['one', 'two', 'three', 'four', 'five', 'six'];
  const budget = await discover({
    index: indexDocument(names.map(name => skillEntry(name, `${name}.md`, padded(name)))),
    artifacts: Object.fromEntries(names.map(name => [base + `${name}.md`, padded(name)])),
  });
  assert.deepEqual(budget.capabilities.map(capability => skillData(skillFiles(capability)).name), ['one', 'two', 'three', 'four']);
  assert.ok(budget.logged.includes('probe.agent_skills:budget_exhausted'));
});
test('downloads are bounded in concurrency and by a total level deadline', async () => {
  assert.equal(maxConcurrentDownloads, 4);
  assert.equal(probeBudgetMs, 10_000);
  const names = Array.from({ length: 12 }, (_, index) => `skill-${index}`);
  const documents = Object.fromEntries(names.map(name => [name, skillDocument(name)]));
  let active = 0;
  let peak = 0;
  const fetcher: typeof fetch = async input => {
    const url = String(input);
    if (url === indexUrl) return json(indexDocument(names.map(name => skillEntry(name, `${name}.md`, documents[name]!))));
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 10));
    active--;
    return markdown(documents[url.slice(base.length).replace(/\.md$/, '')]!);
  };
  const capabilities = await agentSkillsProbe.run(level, probeContext(fetcher, () => {}, { servicePort: 7665 }));
  assert.equal(capabilities.length, 12);
  assert.ok(peak <= maxConcurrentDownloads, `peak concurrency ${peak}`);
  // An exhausted level budget stops further downloads instead of waiting indefinitely.
  const alpha = skillDocument('alpha');
  const stalled = await agentSkillsProbe.run(level, probeContext(async (input, init) => String(input) === indexUrl
    ? json(indexDocument([skillEntry('alpha', 'alpha.md', alpha)]))
    // A real fetch aborts on the signal the probe supplies; this stub does the same and nothing else.
    : new Promise((_, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted')))),
  (event, outcome) => logged.push(`${event}:${outcome}`), { servicePort: 7665, budgetMs: 40 }));
  assert.deepEqual(stalled, []);
});
test('frontmatter acceptance never passes a document the environment API would refuse', () => {
  const accepted = ['alpha', 'alpha-beta', '2fa-setup', 'a'.repeat(64)];
  for (const name of accepted) assert.equal(skillFrontmatterName(skillDocument(name)), name, name);
  assert.equal(skillFrontmatterName('---\nname: "alpha"\ndescription: Quoted.\n---\nbody\n'), 'alpha');
  assert.equal(skillFrontmatterName("---\nname: 'alpha'\n---\nbody\n"), 'alpha');
  assert.equal(skillFrontmatterName('---\r\nname: alpha\r\ndescription: Windows newlines.\r\n---\r\nbody\r\n'), 'alpha');
  assert.equal(skillFrontmatterName('---\n# A comment\nname: alpha\n\nlicense: MIT\n---\nbody\n'), 'alpha');
  assert.equal(skillFrontmatterName('---\ntags: [one, two]\nname: alpha\n---\nbody\n'), 'alpha');
  // Ordinary published descriptions are plain scalars with punctuation: apostrophes,
  // commas, colons inside words, quotes mid-value and closed escaped quoting.
  const published = [
    "---\nname: alpha\ndescription: Cloudflare's official cf CLI (beta), for Workers projects — use cf cli search, etc.\n---\nbody\n",
    '---\nname: alpha\ndescription: Use when a project has wrangler.jsonc, wrangler.json, or wrangler.toml.\n---\nbody\n',
    '---\nname: alpha\ndescription: "Quoted with an escaped \\"inner\\" phrase"\n---\nbody\n',
    "---\nname: alpha\ndescription: 'It''s quoted'\n---\nbody\n",
    '---\nname: alpha\ndescription: Ends with a trailing comment # like this\n---\nbody\n',
    '---\nname: alpha\nallowed-tools: Read, Write\n---\nbody\n',
    '---\nname: alpha # trailing comment\n---\nbody\n',
    // Folded and literal block scalars are the common way to wrap a long description.
    '---\nname: alpha\ndescription: >-\n  Wrapped description for Inertia Rails (React, Vue): shared props, flash and errors\n  across several lines, with TS2344 mentioned.\n---\nbody\n',
    '---\ndescription: |\n  Literal block\n    deeper line\n\n  after a blank line\nname: alpha\n---\nbody\n',
    '---\nname: alpha\ndescription: >+\n  Kept trailing newlines.\n---\nbody\n',
  ];
  for (const document of published) {
    assert.equal(skillFrontmatterName(document), 'alpha', document);
    assert.equal(skillData({ 'SKILL.md': document }).name, 'alpha', document);
  }
  // A name is only read from a form whose exact text is certain.
  assert.equal(skillFrontmatterName('---\nname: "al\\u0070ha"\n---\nbody\n'), null);
  // A closing fence at end of file is a complete document for the service too.
  assert.equal(skillFrontmatterName('---\nname: alpha\n---'), 'alpha');
  const refused = [
    '', 'no frontmatter\n', '---\nname: alpha\n', '--- \nname: alpha\n---\n', '\n---\nname: alpha\n---\n',
    '---\nname:\n---\nbody\n', '---\ntags: [one, two\nname: alpha\n---\nbody\n',
    '---\nname: alpha\ndescription: "unterminated\n---\nbody\n', "---\nname: alpha\ndescription: 'unterminated\n---\nbody\n",
    '---\nname: alpha\ndescription: a: b\n---\nbody\n',
    // A name read from a block scalar is not certain text, and a block whose
    // continuation lines lose indentation is not valid YAML.
    '---\nname: >-\n  alpha\n---\nbody\n', '---\nname: |\n  alpha\n---\nbody\n',
    '---\nname: alpha\ndescription: >-\n    first line\n  less indented\n---\nbody\n',
    '---\nname: alpha\ndescription: >2\n  explicit indentation indicator\n---\nbody\n', '---\nname: 123\n---\nbody\n', '---\nname: 1e5\n---\nbody\n',
    '---\nname: 0x1f\n---\nbody\n', '---\nname: true\n---\nbody\n', '---\nname: null\n---\nbody\n',
    '---\nname: personal\n---\nbody\n', '---\nname: Alpha\n---\nbody\n', '---\nname: alpha beta\n---\nbody\n',
    '---\nname: alpha\nname: beta\n---\nbody\n', '---\nname: &anchor alpha\n---\nbody\n',
    '---\nname: *alias\n---\nbody\n', '---\nname: !!str alpha\n---\nbody\n',
    '---\nname: [alpha]\n---\nbody\n', '---\nname: {a: b}\n---\nbody\n',
    '---\nname:\talpha\n---\nbody\n', '---\n  name: alpha\n---\nbody\n', '---\nmeta:\n  name: alpha\n---\nbody\n',
    '---\nname: alpha\n...\n---\nbody\n', '---\nname: "alpha\n---\nbody\n', '---\ndescription: No name.\n---\nbody\n',
  ];
  for (const document of refused) assert.equal(skillFrontmatterName(document), null, JSON.stringify(document));
  // Everything accepted here must also satisfy the service's own YAML validation.
  for (const name of accepted) assert.equal(skillData({ 'SKILL.md': skillDocument(name) }).name, name);
  for (const document of ['---\nname: "alpha"\ndescription: Quoted.\n---\nbody\n', "---\nname: 'alpha'\n---\nbody\n",
    '---\r\nname: alpha\r\ndescription: Windows newlines.\r\n---\r\nbody\r\n', '---\n# A comment\nname: alpha\n\nlicense: MIT\n---\nbody\n',
    '---\ntags: [one, two]\nname: alpha\n---\nbody\n', '---\nname: alpha\n---']) {
    assert.equal(skillData({ 'SKILL.md': document }).name, 'alpha');
  }
});
