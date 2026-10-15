import { createServer, type Server } from 'node:http';
import { gzipSync } from 'node:zlib';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { skillTargz, skillZip, tar, targz } from './archives.js';
import { digestOf, indexDocument, skillDocument, skillEntry } from './skills.js';

// The one deterministic website behind every hands-on and automated check: the
// hermetic browser fixture, the product QA script and `scripts/stub-site.sh`
// all serve these exact bytes, so a demo shows what the tests verified.
// Digests are taken over the exact served bytes, except where an entry exists to
// be rejected; those entries are listed under `rejected` so a demo can show
// what is excluded and why.
export const fixtureSkills = {
  root: skillDocument('root-skill', 'Fixture root skill body.'),
  project: skillDocument('project-skill', 'Fixture project skill body.'),
  tampered: skillDocument('tampered-skill', 'Body the index misdescribes.'),
};
// Multi-file skills as the observer must report them: paths preserved, text
// exact. `service/dev/seed.ts` carries a copy of `tarSkillFiles`, and a test
// keeps the two identical.
export const tarSkillFiles: Record<string, string> = {
  'SKILL.md': '---\nname: tar-skill\ndescription: A multi-file skill published as a tar.gz archive.\n---\n\n# tar-skill\n\nRead references/guide.md, then run scripts/check.sh only if the user asks.\n',
  'references/guide.md': '# Guide\n\nPublished inside the archive, with accents — ✓.\n',
  'scripts/check.sh': '#!/bin/sh\n# Stored as inert text; Rook never executes it.\necho "checking"\n',
  'assets/notes.txt': 'Plain text assets are kept as text.\n',
};
export const zipSkillFiles: Record<string, string> = {
  'SKILL.md': '---\nname: zip-skill\ndescription: A multi-file skill published as a ZIP archive.\n---\n\n# zip-skill\n\nSee references/api.md.\n',
  'references/api.md': '# API\n\nA nested ZIP reference file.\n',
  'scripts/build.sh': '#!/bin/sh\necho "build"\n',
};
export const docsSkillFiles: Record<string, string> = {
  'SKILL.md': '---\nname: docs-guide\ndescription: Guidance published for the documentation section.\n---\n\n# docs-guide\n\nUse the section references.\n',
  'references/sections.md': '# Sections\n\nDocumentation-only reference.\n',
};
const tarBytes = skillTargz(tarSkillFiles);
const zipBytes = skillZip(zipSkillFiles);
const docsBytes = skillTargz(docsSkillFiles);
const subject = (name: string) => skillDocument(name, 'Skill that must be rejected.');
// Hostile or unsupported archives, each with a correct digest: the digest proves
// the bytes are the ones the index named, not that they are safe to unpack.
export const rejected = {
  'bad-traversal': { why: 'a path escapes the skill directory', bytes: targz([{ path: 'SKILL.md', data: subject('bad-traversal') }, { path: '../escape.md', data: 'x' }]) },
  'bad-symlink': { why: 'a symbolic link', bytes: targz([{ path: 'SKILL.md', data: subject('bad-symlink') }, { path: 'link', type: '2', link: '/etc/passwd' }]) },
  'bad-binary': { why: 'a binary file; skills are text only', bytes: skillTargz({ 'SKILL.md': subject('bad-binary'), 'assets/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00, 0xfe]) }) },
  'bad-bomb': { why: 'unpacks far beyond the size limit', bytes: gzipSync(Buffer.alloc(20 * 1024 * 1024)) },
  'bad-collision': { why: 'two files differ only by letter case', bytes: skillTargz({ 'SKILL.md': subject('bad-collision'), 'Notes.md': 'a', 'notes.md': 'b' }) },
  'bad-unsupported': { why: 'an uncompressed tar, which is not a supported archive format', bytes: tar([{ path: 'SKILL.md', data: subject('bad-unsupported') }]) },
  'bad-wrongtype': { why: 'served as an HTML page', bytes: skillTargz({ 'SKILL.md': subject('bad-wrongtype') }), type: 'text/html' },
};
const rejectedEntries = Object.entries(rejected).map(([name, item]) => skillEntry(name, `${name}.tar.gz`, item.bytes, 'archive'));
const rootIndex = indexDocument([
  skillEntry('root-skill', 'root-skill.md', fixtureSkills.root),
  skillEntry('tar-skill', 'tar-skill.tar.gz', tarBytes, 'archive'),
  { ...skillEntry('tampered-skill', 'tampered-skill.md', fixtureSkills.tampered), digest: digestOf('different bytes entirely') },
  ...rejectedEntries,
]);
const projectIndex = indexDocument([
  skillEntry('project-skill', '/project/no-file/skills/project-skill.md', fixtureSkills.project),
  skillEntry('zip-skill', '/project/no-file/skills/zip-skill.zip', zipBytes, 'archive'),
]);
const docsIndex = indexDocument([skillEntry('docs-guide', 'docs-guide.tar.gz', docsBytes, 'archive')]);

export interface StubRoute { type: string; body: string | Uint8Array; status?: number; location?: string }
export function stubRoutes(): Map<string, StubRoute> {
  const text = (body: string) => ({ type: 'text/plain', body });
  const page = (title: string) => ({ type: 'text/html', body: `<!doctype html><title>${title}</title><h1>${title}</h1>` });
  const routes = new Map<string, StubRoute>([
    ['/llms.txt', text('# Root fixture capability\n')],
    ['/project/no-file/llms.txt', text('# Project fixture capability\n')],
    ['/docs/llms.txt', text('# Docs fixture capability\n')],
    ['/' + agentSkillsPath, { type: 'application/json', body: rootIndex }],
    ['/project/no-file/' + agentSkillsPath, { type: 'application/json', body: projectIndex }],
    ['/docs/' + agentSkillsPath, { type: 'application/json', body: docsIndex }],
    ['/.well-known/agent-skills/root-skill.md', { type: 'text/markdown', body: fixtureSkills.root }],
    ['/.well-known/agent-skills/tampered-skill.md', { type: 'text/markdown', body: fixtureSkills.tampered }],
    ['/.well-known/agent-skills/tar-skill.tar.gz', { type: 'application/gzip', body: tarBytes }],
    ['/project/no-file/skills/project-skill.md', { type: 'text/markdown', body: fixtureSkills.project }],
    ['/project/no-file/skills/zip-skill.zip', { type: 'application/zip', body: zipBytes }],
    ['/docs/.well-known/agent-skills/docs-guide.tar.gz', { type: 'application/gzip', body: docsBytes }],
    ['/html/llms.txt', { type: 'text/html', body: '<h1>Not a capability</h1>' }],
    ['/redirect/llms.txt', { type: 'text/plain', body: '', status: 302, location: '/llms.txt' }],
    ['/project/no-file/notes.txt', text('Visible plain-text fixture, not an HTML page.\n')],
    ['/project/no-file/file.pdf', { type: 'application/pdf', body: '%PDF-1.4 fixture' }],
    ['/project/no-file/missing', { type: 'text/html', body: '<h1>Not found</h1>', status: 404 }],
  ]);
  for (const [name, item] of Object.entries(rejected)) {
    routes.set(`/.well-known/agent-skills/${name}.tar.gz`, { type: 'type' in item ? item.type : 'application/gzip', body: item.bytes });
  }
  for (const path of ['/project/no-file/doc', '/project/no-file/other', '/html/doc', '/redirect/doc']) routes.set(path, page('Nested fixture page'));
  routes.set('/docs/guide', page('Docs guide page'));
  routes.set('/', page('Stub site root'));
  return routes;
}
export interface StubSite { base: string; requests: string[]; close: () => Promise<void> }
// Serves the site on a loopback port (0 picks a free one) and records every
// requested path, which is how tests prove what was and was not fetched.
export async function serveStub(port = 0): Promise<StubSite> {
  const requests: string[] = [];
  const routes = stubRoutes();
  const server: Server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://stub').pathname;
    requests.push(path);
    const route = routes.get(path);
    if (!route) { res.writeHead(404); res.end(); return; }
    res.setHeader('content-type', route.type);
    if (route.location) res.setHeader('location', route.location);
    res.writeHead(route.status ?? 200);
    res.end(route.body);
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Stub site address unavailable');
  return { base: `http://127.0.0.1:${address.port}`, requests, close: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) };
}
