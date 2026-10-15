import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { agentSkillsPath, discoverySchema, maxIndexArchives, maxIndexEntries, maxListedSkills, parseIndex, validSkillName } from '../src/agent-skills-index.js';
import { digestOf, indexDocument, skillDocument, skillEntry } from './skills.js';

const indexUrl = 'https://example.org/project/' + agentSkillsPath;
const entry = (overrides: Record<string, unknown> = {}) => ({ ...skillEntry('alpha', 'alpha/SKILL.md', skillDocument('alpha')), ...overrides });

test('the index is probed at the well-known path and only the exact v0.2.0 schema is recognized', () => {
  assert.equal(agentSkillsPath, '.well-known/agent-skills/index.json');
  assert.equal(discoverySchema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  assert.equal(parseIndex(indexDocument([entry()]), indexUrl)?.entries.length, 1);
  for (const unsupported of [
    'https://schemas.agentskills.io/discovery/0.1.0/schema.json',
    'https://schemas.agentskills.io/discovery/0.3.0/schema.json',
    'https://schemas.agentskills.io/discovery/0.2.0/schema.json#fragment',
    'https://schemas.agentskills.io/discovery/0.2.0/',
    '',
  ]) {
    assert.equal(parseIndex(indexDocument([entry()], unsupported), indexUrl), null, unsupported);
  }
  assert.equal(parseIndex(JSON.stringify({ skills: [entry()] }), indexUrl), null);
});
test('unusable index bodies yield no index at all instead of throwing', () => {
  for (const body of ['', 'not json', '<!doctype html><title>Sign in</title>', '[]', 'null', '"text"',
    JSON.stringify({ $schema: discoverySchema }), JSON.stringify({ $schema: discoverySchema, skills: {} }),
    JSON.stringify({ $schema: discoverySchema, skills: 'alpha' })]) {
    assert.equal(parseIndex(body, indexUrl), null, JSON.stringify(body.slice(0, 20)));
  }
  // An index that lists nothing usable is still a parsed index with no entries.
  assert.deepEqual(parseIndex(indexDocument([]), indexUrl), { entries: [], rejected: 0, omitted: 0 });
});
test('relative, path-absolute and absolute entry URLs resolve against the index URL', () => {
  const resolved = (url: string) => parseIndex(indexDocument([entry({ url })]), indexUrl)?.entries[0]?.url;
  assert.equal(resolved('alpha/SKILL.md'), 'https://example.org/project/.well-known/agent-skills/alpha/SKILL.md');
  assert.equal(resolved('./alpha.md'), 'https://example.org/project/.well-known/agent-skills/alpha.md');
  assert.equal(resolved('../../skills/alpha.md'), 'https://example.org/project/skills/alpha.md');
  assert.equal(resolved('/skills/alpha.md'), 'https://example.org/skills/alpha.md');
  assert.equal(resolved('https://cdn.example.net/alpha.md'), 'https://cdn.example.net/alpha.md');
});
test('entry URLs that are unsafe to fetch are rejected, including downgrades and embedded credentials', () => {
  const rejected = (url: string) => {
    const parsed = parseIndex(indexDocument([entry({ url })]), indexUrl)!;
    assert.deepEqual(parsed.entries, [], url);
    assert.equal(parsed.rejected, 1, url);
  };
  for (const url of ['http://example.org/alpha.md', 'ftp://example.org/alpha.md', 'file:///etc/passwd',
    'data:text/plain,alpha', 'javascript:alert(1)', 'https://user:pass@example.org/alpha.md',
    'https://example.org/' + 'a'.repeat(2048), '', 'not a url']) rejected(url);
  // A plain-HTTP index may only point at plain HTTP, which keeps local fixtures working.
  const local = 'http://127.0.0.1:8123/project/' + agentSkillsPath;
  assert.equal(parseIndex(indexDocument([entry({ url: 'alpha.md' })]), local)?.entries[0]?.url, 'http://127.0.0.1:8123/project/.well-known/agent-skills/alpha.md');
});
test('malformed entries are isolated and never discard the valid ones', () => {
  const good = skillEntry('alpha', 'alpha.md', skillDocument('alpha'));
  const bad: unknown[] = [
    null, 'alpha', 42, [],
    entry({ name: 'Alpha' }), entry({ name: '-alpha' }), entry({ name: 'alpha--beta' }), entry({ name: 'alpha-' }),
    entry({ name: 'a'.repeat(65) }), entry({ name: '' }), entry({ name: 'personal' }), entry({ name: 7 }),
    entry({ description: 7 }), entry({ description: 'x'.repeat(1025) }),
    entry({ type: 'skill' }), entry({ type: 'agents-md' }), entry({ type: null }),
    entry({ digest: 'sha256:' + 'A'.repeat(64) }), entry({ digest: 'sha256:' + 'a'.repeat(63) }),
    entry({ digest: 'sha512:' + 'a'.repeat(128) }), entry({ digest: 'a'.repeat(64) }), entry({ digest: undefined }),
  ];
  for (const listed of bad) {
    const parsed = parseIndex(indexDocument([listed, good]), indexUrl)!;
    assert.deepEqual(parsed.entries.map(item => item.name), ['alpha'], JSON.stringify(listed));
    assert.equal(parsed.rejected, 1, JSON.stringify(listed));
    assert.equal(parsed.omitted, 0);
  }
  // Unknown fields are ignored rather than treated as a broken entry.
  assert.equal(parseIndex(indexDocument([{ ...good, license: 'MIT', version: 3 }]), indexUrl)?.entries.length, 1);
  assert.equal(parseIndex(JSON.stringify({ $schema: discoverySchema, skills: [good], generated: 'today' }), indexUrl)?.entries.length, 1);
});
test('archive entries are returned with their type, and duplicates keep the first', () => {
  const archive = skillEntry('zipped', 'zipped.zip', 'pretend archive bytes', 'archive');
  const first = skillEntry('alpha', 'first.md', skillDocument('alpha'));
  const second = skillEntry('alpha', 'second.md', skillDocument('alpha', 'Different body.'));
  const parsed = parseIndex(indexDocument([archive, first, second]), indexUrl)!;
  assert.deepEqual(parsed.entries.map(item => [item.name, item.type, item.url]), [
    ['zipped', 'archive', 'https://example.org/project/.well-known/agent-skills/zipped.zip'],
    ['alpha', 'skill-md', 'https://example.org/project/.well-known/agent-skills/first.md'],
  ]);
  assert.equal(parsed.omitted, 0);
  // A repeated name is a discarded entry like any other unusable one.
  assert.equal(parsed.rejected, 1);
  assert.deepEqual(parsed.entries[1], { name: 'alpha', type: 'skill-md', url: 'https://example.org/project/.well-known/agent-skills/first.md', digest: digestOf(skillDocument('alpha')) });
});
test('a bounded number of skills is taken, with a smaller bound for archives', () => {
  assert.equal(maxIndexEntries, 20);
  assert.equal(maxIndexArchives, 10);
  assert.equal(maxListedSkills, 200);
  const many = Array.from({ length: maxIndexEntries + 5 }, (_, index) => skillEntry(`skill-${index}`, `skill-${index}.md`, skillDocument(`skill-${index}`)));
  const parsed = parseIndex(indexDocument(many), indexUrl)!;
  assert.equal(parsed.entries.length, maxIndexEntries);
  assert.deepEqual(parsed.entries.at(-1)?.name, `skill-${maxIndexEntries - 1}`);
  // Archives past their own bound are left out without being downloaded and do
  // not use up the general bound, so single-file skills after them are still taken.
  const archives = Array.from({ length: 30 }, (_, index) => skillEntry(`archive-${index}`, `archive-${index}.zip`, 'bytes', 'archive'));
  const mixed = parseIndex(indexDocument([...archives, skillEntry('alpha', 'alpha.md', skillDocument('alpha'))]), indexUrl)!;
  assert.deepEqual(mixed.entries.map(item => item.name), [...archives.slice(0, maxIndexArchives).map(item => item.name), 'alpha']);
  assert.equal(mixed.omitted, 30 - maxIndexArchives);
  // The combined bound still applies, and scanning is bounded so an unbounded list cannot force unbounded work.
  const interleaved = Array.from({ length: 60 }, (_, index) => index % 2 ? skillEntry(`a-${index}`, `a-${index}.zip`, 'bytes', 'archive') : skillEntry(`s-${index}`, `s-${index}.md`, skillDocument(`s-${index}`)));
  assert.equal(parseIndex(indexDocument(interleaved), indexUrl)!.entries.length, maxIndexEntries);
  const padding = Array.from({ length: maxListedSkills }, (_, index) => skillEntry(`pad-${index}`, `pad-${index}.zip`, 'bytes', 'archive'));
  const beyond = parseIndex(indexDocument([...padding, skillEntry('omega', 'omega.md', skillDocument('omega'))]), indexUrl)!;
  assert.equal(beyond.entries.length, maxIndexArchives);
  assert.equal(beyond.entries.some(item => item.name === 'omega'), false);
  assert.equal(beyond.omitted, maxListedSkills - maxIndexArchives);
});
test('skill names accepted here are exactly the names the environment API accepts', () => {
  for (const name of ['alpha', 'alpha-beta', 'a', 'a1-2b', 'a'.repeat(64)]) assert.equal(validSkillName(name), true, name);
  for (const name of ['', 'Alpha', 'alpha_beta', 'alpha--beta', '-alpha', 'alpha-', 'a'.repeat(65), 'personal', 'álpha', 'alpha beta']) {
    assert.equal(validSkillName(name), false, name);
  }
});
