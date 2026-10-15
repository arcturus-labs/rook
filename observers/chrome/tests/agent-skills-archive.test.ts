import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { agentSkillsProbe, maxArchiveTotalBytes, maxArchiveBytes, maxSkillTotalBytes } from '../src/agent-skills.js';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { activationBody, activationBodyLimit, fitActivation } from '../src/core.js';
import { probeContext, type ProbeOptions } from '../src/fetching.js';
import { skillData } from '../../../service/services/artifact/validation.js';
import { skillTargz, skillZip, tar, targz, zip } from './archives.js';
import { digestOf, indexDocument, skillDocument, skillEntry } from './skills.js';

const level = 'https://example.org/project';
const indexUrl = level + '/' + agentSkillsPath;
const base = level + '/.well-known/agent-skills/';
const json = (body: string) => new Response(body, { headers: { 'content-type': 'application/json' } });
const binary = (body: Uint8Array, type = 'application/gzip') => new Response(body, { headers: { 'content-type': type } });
const markdown = (body: string) => new Response(body, { headers: { 'content-type': 'text/markdown' } });
type Artifact = string | Uint8Array | Response;
const archiveEntry = (name: string, bytes: Uint8Array, extension = 'tar.gz') => skillEntry(name, `${name}.${extension}`, bytes, 'archive');

function site(index: string | undefined, artifacts: Record<string, Artifact>) {
  const requests: { url: string; credentials: RequestCredentials; redirect: RequestRedirect }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, credentials: init?.credentials ?? 'same-origin', redirect: init?.redirect ?? 'follow' });
    if (url === indexUrl) return index === undefined ? new Response('', { status: 404 }) : json(index);
    const artifact = artifacts[url];
    if (artifact === undefined) return new Response('', { status: 404 });
    if (artifact instanceof Response) return artifact.clone();
    return typeof artifact === 'string' ? markdown(artifact) : binary(artifact);
  };
  return { requests, fetcher };
}
async function discover(entries: unknown[], artifacts: Record<string, Artifact>, options: ProbeOptions = {}, where = level) {
  const logged: string[] = [];
  const { fetcher, requests } = site(indexDocument(entries), artifacts);
  const capabilities = await agentSkillsProbe.run(where, probeContext(fetcher, (event, outcome) => logged.push(`${event}:${outcome}`), { servicePort: 7665, ...options }));
  return { capabilities, requests, logged };
}
const filesOf = (capability: unknown) => (capability as { files: Record<string, string> }).files;
const names = (capabilities: unknown[]) => capabilities.map(capability => skillData(filesOf(capability)).name);
const archiveFiles = (name: string, extra: Record<string, string | Uint8Array> = {}) => ({
  'SKILL.md': skillDocument(name), 'references/guide.md': '# Guide — ✓\n', 'scripts/run.sh': '#!/bin/sh\nrm -rf / # inert text\n', ...extra,
});

test('tar.gz and ZIP skills become multi-file capabilities with exact text, accepted by the environment API', async () => {
  const files = archiveFiles('alpha');
  const targzBytes = skillTargz(files);
  const zipBytes = skillZip(archiveFiles('beta'));
  const { capabilities, requests, logged } = await discover(
    [archiveEntry('alpha', targzBytes), archiveEntry('beta', zipBytes, 'zip')],
    { [base + 'alpha.tar.gz']: targzBytes, [base + 'beta.zip']: binary(zipBytes, 'application/zip') });
  assert.deepEqual(capabilities, [{ type: 'skill', files }, { type: 'skill', files: archiveFiles('beta') }]);
  assert.deepEqual(names(capabilities), ['alpha', 'beta']);
  // Scripts are inert text, stored exactly as published.
  assert.equal(filesOf(capabilities[0])['scripts/run.sh'], files['scripts/run.sh']);
  assert.ok(requests.every(request => request.redirect === 'manual' && request.credentials === 'include'));
  assert.ok(logged.includes('probe.agent_skills:archive_extracted'));
  assert.ok(logged.includes('probe.agent_skills:hit'));
});
test('the archive format comes from magic bytes, not from the declared content type', async () => {
  const gz = skillTargz(archiveFiles('alpha'));
  const zp = skillZip(archiveFiles('beta'));
  const served = (bytes: Uint8Array, type: string | null) => new Response(bytes, type === null ? {} : { headers: { 'content-type': type } });
  for (const type of ['application/octet-stream', 'binary/octet-stream', 'application/x-gzip', 'application/zip', 'application/x-zip-compressed', 'text/plain', null]) {
    const { capabilities } = await discover([archiveEntry('alpha', gz), archiveEntry('beta', zp, 'zip')], { [base + 'alpha.tar.gz']: served(gz, type), [base + 'beta.zip']: served(zp, type) });
    assert.deepEqual(names(capabilities), ['alpha', 'beta'], String(type));
  }
  // A ZIP named .tar.gz (or the reverse) still extracts as what its bytes are.
  const swapped = await discover([archiveEntry('alpha', zp.length ? skillZip(archiveFiles('alpha')) : zp, 'tar.gz')], { [base + 'alpha.tar.gz']: skillZip(archiveFiles('alpha')) });
  assert.deepEqual(names(swapped.capabilities), ['alpha']);
});
test('HTML and JSON documents, redirects and errors are never archives', async () => {
  const gz = skillTargz(archiveFiles('alpha'));
  const good = skillTargz(archiveFiles('omega'));
  for (const response of [new Response(gz, { headers: { 'content-type': 'text/html' } }), new Response(gz, { headers: { 'content-type': 'application/json' } }),
    new Response(gz, { headers: { 'content-type': 'application/vnd.api+json' } }), new Response(gz, { status: 403, headers: { 'content-type': 'application/gzip' } }),
    new Response('', { status: 302, headers: { location: '/login' } })]) {
    const { capabilities, logged } = await discover([archiveEntry('alpha', gz), archiveEntry('omega', good)], { [base + 'alpha.tar.gz']: response, [base + 'omega.tar.gz']: good });
    assert.deepEqual(names(capabilities), ['omega']);
    assert.ok(logged.includes('probe.agent_skills:artifact_rejected'));
  }
});
test('the digest covers the raw archive bytes and is checked before anything is decompressed or parsed', async () => {
  const bomb = gzipSync(Buffer.alloc(20 * 1024 * 1024));
  const real = skillTargz(archiveFiles('alpha'));
  const constructed: string[] = [];
  const original = globalThis.DecompressionStream;
  globalThis.DecompressionStream = class extends original { constructor(format: CompressionFormat) { constructed.push(format); super(format); } };
  try {
    // Index digest describes other bytes: the (malformed, bombing) body must never reach a decompressor or parser.
    for (const served of [bomb, real, Buffer.from('not an archive'), zip([{ path: 'SKILL.md', data: 'x' }])]) {
      const { capabilities, logged } = await discover([{ ...archiveEntry('alpha', real), digest: digestOf('different bytes') }], { [base + 'alpha.tar.gz']: served });
      assert.deepEqual(capabilities, []);
      assert.deepEqual(logged.filter(line => /archive_|digest/.test(line)), ['probe.agent_skills:digest_mismatch']);
    }
    assert.deepEqual(constructed, []);
    // A digest over the decompressed tar instead of the served bytes is just as wrong.
    const tarBytes = tar(Object.entries(archiveFiles('alpha')).map(([path, data]) => ({ path, data })));
    const wrong = await discover([{ ...archiveEntry('alpha', real), digest: digestOf(tarBytes) }], { [base + 'alpha.tar.gz']: real });
    assert.deepEqual(wrong.capabilities, []);
    assert.deepEqual(constructed, []);
    const ok = await discover([archiveEntry('alpha', real)], { [base + 'alpha.tar.gz']: real });
    assert.equal(ok.capabilities.length, 1);
    assert.ok(constructed.length > 0);
  } finally { globalThis.DecompressionStream = original; }
});
test('unsupported formats and unreadable bytes drop only that skill, each with one content-free category', async () => {
  const good = skillTargz(archiveFiles('omega'));
  const cases: [string, Uint8Array, string][] = [
    ['plain text', Buffer.from('just text'), 'archive_unsupported'],
    ['bare tar', tar([{ path: 'SKILL.md', data: skillDocument('subject') }]), 'archive_unsupported'],
    ['zstd', Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0, 0, 0]), 'archive_unsupported'],
    ['empty', new Uint8Array(0), 'archive_unsupported'],
    ['truncated gzip', skillTargz(archiveFiles('subject')).subarray(0, 40), 'archive_invalid'],
    ['wrong name', skillTargz({ ...archiveFiles('subject'), 'SKILL.md': skillDocument('another') }), 'archive_invalid'],
    ['no SKILL.md', skillTargz({ 'README.md': 'x' }), 'archive_invalid'],
    ['wrapper directory', skillTargz({ 'subject/SKILL.md': skillDocument('subject') }), 'archive_invalid'],
    ['invalid frontmatter', skillTargz({ 'SKILL.md': '---\nname: subject\n  nested: oops\n---\nbody\n' }), 'archive_invalid'],
    ['traversal', targz([{ path: 'SKILL.md', data: skillDocument('subject') }, { path: '../escape.md', data: 'x' }]), 'archive_unsafe'],
    ['absolute path', targz([{ path: 'SKILL.md', data: skillDocument('subject') }, { path: '/etc/passwd', data: 'x' }]), 'archive_unsafe'],
    ['symlink', targz([{ path: 'SKILL.md', data: skillDocument('subject') }, { path: 'link', type: '2', link: '/etc/passwd' }]), 'archive_unsafe'],
    ['hard link', targz([{ path: 'SKILL.md', data: skillDocument('subject') }, { path: 'link', type: '1', link: 'SKILL.md' }]), 'archive_unsafe'],
    ['case collision', skillTargz({ ...archiveFiles('subject'), 'Refs.md': 'a', 'refs.md': 'b' }), 'archive_unsafe'],
    ['zip symlink', zip([{ path: 'SKILL.md', data: skillDocument('subject') }, { path: 'l', data: '/etc', unixMode: 0o120777 }]), 'archive_unsafe'],
    ['binary file', skillTargz({ ...archiveFiles('subject'), 'assets/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00]) }), 'archive_binary_unsupported'],
    ['nul file', skillZip({ ...archiveFiles('subject'), 'data.txt': 'a\u0000b' }), 'archive_binary_unsupported'],
    ['gzip bomb', gzipSync(Buffer.alloc(100 * 1024 * 1024)), 'archive_bomb'],
    ['oversized file', skillTargz({ ...archiveFiles('subject'), 'big.txt': 'a'.repeat(300_000) }), 'archive_bomb'],
    ['zip bad crc', zip([{ path: 'SKILL.md', data: skillDocument('subject'), crc: 1 }]), 'archive_invalid'],
    ['zip encrypted', zip([{ path: 'SKILL.md', data: skillDocument('subject'), flags: 1 }]), 'archive_unsupported'],
  ];
  for (const [label, bytes, category] of cases) {
    const { capabilities, logged } = await discover([archiveEntry('subject', bytes), archiveEntry('omega', good)], { [base + 'subject.tar.gz']: bytes, [base + 'omega.tar.gz']: good });
    assert.deepEqual(names(capabilities), ['omega'], label);
    assert.deepEqual(logged.filter(line => /archive_/.test(line) && !line.endsWith('archive_extracted')), [`probe.agent_skills:${category}`], label);
  }
});
test('diagnostics never contain archive paths, names or contents', async () => {
  const marker = 'secret-marker-7f3a';
  const bytes = targz([{ path: 'SKILL.md', data: skillDocument('subject', marker) }, { path: `${marker}/../escape.md`, data: marker }]);
  const { logged } = await discover([archiveEntry('subject', bytes)], { [base + 'subject.tar.gz']: bytes });
  assert.ok(logged.length > 0);
  assert.ok(logged.every(line => /^probe\.agent_skills:[a-z_]+$/.test(line)));
  assert.equal(logged.join('\n').includes(marker), false);
});
test('archive URLs follow the single-file origin and credential rules', async () => {
  const bytes = skillTargz(archiveFiles('alpha'));
  const cdn = 'https://cdn.example.net/alpha.tar.gz';
  const entry = skillEntry('alpha', cdn, bytes, 'archive');
  const denied = await discover([entry], { [cdn]: bytes });
  assert.deepEqual(denied.capabilities, []);
  assert.deepEqual(denied.requests.map(request => request.url), [indexUrl]);
  const granted = await discover([entry], { [cdn]: bytes }, { permitted: async () => true });
  assert.deepEqual(names(granted.capabilities), ['alpha']);
  assert.deepEqual(granted.requests.map(request => request.credentials), ['include', 'omit']);
  // Never the Rook service, never a downgrade, never embedded credentials.
  const local = 'http://127.0.0.1:8123';
  const localIndex = local + '/' + agentSkillsPath;
  const requested: string[] = [];
  const blocked = await agentSkillsProbe.run(local, probeContext(async input => {
    requested.push(String(input));
    return String(input) === localIndex ? json(indexDocument([skillEntry('alpha', 'http://127.0.0.1:17665/a.tar.gz', bytes, 'archive')])) : binary(bytes);
  }, () => {}, { servicePort: 17665, permitted: async () => true }));
  assert.deepEqual(blocked, []);
  assert.deepEqual(requested, [localIndex]);
  for (const url of ['http://example.org/a.tar.gz', 'https://user:pass@example.org/a.tar.gz']) {
    const result = await discover([skillEntry('alpha', url, bytes, 'archive')], { [url]: bytes }, { permitted: async () => true });
    assert.deepEqual(result.requests.map(request => request.url), [indexUrl], url);
  }
});
test('archive and single-file budgets are separate, in index order, and an over-budget archive is skipped without stopping later ones', async () => {
  assert.equal(maxArchiveBytes, 512 * 1024);
  assert.equal(maxArchiveTotalBytes, 640 * 1024);
  assert.equal(maxSkillTotalBytes, 256 * 1024);
  // Random-looking text keeps the compressed size close to the unpacked size, so it fits maxArchiveBytes.
  const filler = (seed: number, length: number) => { let out = ''; for (let counter = 0; out.length < length; counter++) out += createHash('sha256').update(`${seed}:${counter}`).digest('hex'); return out.slice(0, length); };
  const heavy = (name: string, size: number) => skillTargz({ 'SKILL.md': skillDocument(name), 'data.txt': filler(name.length * 7919, size) });
  const sizes: Record<string, number> = { one: 250_000, two: 250_000, three: 250_000, small: 10_000 };
  const archives = Object.fromEntries(Object.entries(sizes).map(([name, size]) => [name, heavy(name, size)]));
  const single = skillDocument('plain');
  const { capabilities, logged } = await discover(
    [...Object.entries(archives).map(([name, bytes]) => archiveEntry(name, bytes)), skillEntry('plain', 'plain.md', single)],
    { ...Object.fromEntries(Object.entries(archives).map(([name, bytes]) => [base + name + '.tar.gz', bytes])), [base + 'plain.md']: single });
  // 250k + 250k fits 640 KiB; the third does not, but the later small one and the single-file skill still do.
  assert.deepEqual(names(capabilities), ['one', 'two', 'small', 'plain']);
  assert.ok(logged.includes('probe.agent_skills:budget_exhausted'));
  // Archives cannot starve single-file skills: that budget is untouched by archive bytes.
  assert.equal(logged.filter(line => line.endsWith('oversized')).length, 0);
});
test('a stalled archive download is dropped by the level deadline without affecting the others', async () => {
  const good = skillTargz(archiveFiles('omega'));
  const stalled = skillTargz(archiveFiles('stalled'));
  const logged: string[] = [];
  const capabilities = await agentSkillsProbe.run(level, probeContext(async (input, init) => {
    const url = String(input);
    if (url === indexUrl) return json(indexDocument([archiveEntry('stalled', stalled), archiveEntry('omega', good)]));
    if (url.endsWith('omega.tar.gz')) return binary(good);
    return new Promise((_, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted'))));
  }, (event, outcome) => logged.push(`${event}:${outcome}`), { servicePort: 7665, budgetMs: 100 }));
  assert.deepEqual(names(capabilities), ['omega']);
});
test('an oversized or declared-oversized archive is dropped before any decompression', async () => {
  const huge = Buffer.alloc(maxArchiveBytes + 1, 1);
  const good = skillTargz(archiveFiles('omega'));
  const declared = new Response(good, { headers: { 'content-type': 'application/gzip', 'content-length': String(maxArchiveBytes + 1) } });
  for (const served of [huge, declared]) {
    const { capabilities, logged } = await discover([archiveEntry('big', good), archiveEntry('omega', good)], { [base + 'big.tar.gz']: served, [base + 'omega.tar.gz']: good });
    assert.deepEqual(names(capabilities), ['omega']);
    assert.ok(logged.includes('probe.agent_skills:oversized'));
  }
});
test('mixed levels: bad archives, good archives, single-file skills and the leaf are isolated from each other', async () => {
  const good = skillTargz(archiveFiles('good'));
  const single = skillDocument('single');
  const bad = targz([{ path: 'SKILL.md', data: skillDocument('bad') }, { path: '../x', data: 'x' }]);
  const { capabilities } = await discover(
    [archiveEntry('bad', bad), skillEntry('single', 'single.md', single), archiveEntry('good', good), { ...archiveEntry('missing', good) }],
    { [base + 'bad.tar.gz']: bad, [base + 'single.md']: single, [base + 'good.tar.gz']: good });
  assert.deepEqual(names(capabilities), ['single', 'good']);
});
test('extraction code is pure: no network, no browser APIs, no evaluation, and archive work uses the shared extraction limit', async () => {
  const sources = await Promise.all((await readdir(new URL('../src/', import.meta.url))).filter(file => file.startsWith('archive-')).map(file => readFile(new URL('../src/' + file, import.meta.url), 'utf8')));
  assert.ok(sources.length >= 4);
  for (const source of sources) for (const banned of ['fetch(', 'chrome.', 'eval(', 'new Function', 'import(', 'XMLHttpRequest', 'WebAssembly']) assert.equal(source.includes(banned), false, banned);
  assert.match(await readFile(new URL('../src/agent-skills.ts', import.meta.url), 'utf8'), /withExtractionSlot/);
});
test('multi-file skills that outgrow the activation body are dropped whole from the end, never truncated', () => {
  const big = (name: string) => ({ type: 'skill' as const, files: { 'SKILL.md': skillDocument(name), 'data.txt': 'x'.repeat(400_000) } });
  const metadata = { url: 'https://example.org', title: 'Example' };
  const fitted = fitActivation('web:example.org', [{ type: 'llms_txt', text: '# kept' }, big('one'), big('two'), big('three')], metadata);
  assert.ok(new TextEncoder().encode(activationBody('web:example.org', fitted, metadata)).length <= activationBodyLimit);
  assert.deepEqual(fitted.map(capability => capability.type), ['llms_txt', 'skill', 'skill']);
  assert.deepEqual(fitted.filter(capability => capability.type === 'skill').map(capability => skillData(filesOf(capability)).name), ['one', 'two']);
});
