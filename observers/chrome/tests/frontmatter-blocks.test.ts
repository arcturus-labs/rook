import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { skillFrontmatterName } from '../src/agent-skills.js';
import { skillData } from '../../../service/services/artifact/validation.js';

const document = (header: string) => `---\n${header}\n---\n\n# Body\n`;
const serviceName = (header: string) => { try { return skillData({ 'SKILL.md': document(header) }).name; } catch { return null; } };

// Shapes published skills really use: nested maps for metadata and block lists for tools.
const accepted = [
  "name: alpha\nmetadata:\n  author: someone\n  version: '2.4.0'\n  bundle: storybook-workbench",
  'name: alpha\nallowed-tools:\n  - Grep\n  - Glob\n  - Read',
  'name: alpha\nallowed-tools:\n- Grep\n- Read\nlicense: MIT',
  'name: alpha\nmetadata:\n  vendor:\n    # comment inside\n    first: a\n    second: [b, c]\n  other: x\nlicense: MIT',
  'name: alpha\nmetadata:\n  list:\n    - one\n    - "two"\n  note: >-\n    folded text\n    more text\nlicense: MIT',
  'name: alpha\ndescription: Plain.\nmetadata:\n\n  # comment first\n  key: value # trailing comment\n',
  'metadata:\n    deep: 4 spaces\nname: alpha',
  'name: alpha\ntemplates: [a.md, b.md]   # trailing comment\nmetadata:\n  vendor:\n    scripts: [x.sh]   # c\n    wrappers: false',
  'name: alpha\nempty:\nmetadata:\n  empty-child:\n  other: 1',
];
const refused = [
  // Inconsistent indentation, tabs, a mix of map and list at one level, nesting under a scalar.
  'name: alpha\nmetadata:\n  a: 1\n   b: 2', 'name: alpha\nmetadata:\n  a: 1\n b: 2', 'name: alpha\nmetadata:\n\ta: 1',
  'name: alpha\nmetadata:\n  - a\n  b: 1', 'name: alpha\nmetadata:\n  a: 1\n  - b',
  'name: alpha\nscalar: value\n  nested: oops', 'name: alpha\nmetadata:\n  a: 1\n  a: 2', 'name: alpha\nmetadata:\n  a: 1\nmetadata:\n  b: 2',
  // Items and values this recognizer does not resolve with certainty.
  'name: alpha\nlist:\n  - key: value', 'name: alpha\nlist:\n  - - nested', 'name: alpha\nlist:\n  - &anchor x', 'name: alpha\nlist:\n  -',
  'name: alpha\nmetadata:\n  "quoted-key": 1', 'name: alpha\nmetadata:\n  ? complex\n  : key', 'name: alpha\nmetadata:\n  multi: first\n    continued line',
  'name: alpha\nmetadata:\n  a: [unclosed', 'name: alpha\nk: [a, b # comment swallows the bracket', 'name: alpha\nk: [a] trailing # words', 'name: alpha\nmetadata:\n  a: |2\n    explicit indent', 'name: alpha\nmetadata:\n  a: >\n    ok\n  b: >\n  less\n   weird',
  'name:\n  nested: alpha', 'name:\n  - alpha',
];
test('nested block mappings and lists of recognized scalars are accepted, and only when the service accepts them too', () => {
  for (const header of accepted) {
    assert.equal(skillFrontmatterName(document(header)), 'alpha', header);
    assert.equal(serviceName(header), 'alpha', header);
  }
  for (const header of refused) assert.equal(skillFrontmatterName(document(header)), null, header);
});
test('differential: whatever this recognizes, the service validator accepts with the same name', () => {
  const lines = ['name: alpha', 'description: Plain text.', 'metadata:', '  author: me', '  nested:', '    deep: 1', '    - item', '  - item', '- item', 'tools:', '  - a', '  - b: c',
    '   odd: 1', '  # comment', '# comment', '', 'key: [a, b]', 'key: [a, b]   # c', 'key: [a # b]', 'key: {a: b} # c', 'key: {a: b}', 'folded: >-', '  text', '    more', 'literal: |', '  line', 'dup: 1', 'dup: 2', ' lead: 1', 'x: "q"', "y: 'q'", 'z: a: b', 'tab:\t1'];
  let seed = 424242;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff);
  let recognized = 0;
  for (let round = 0; round < 6000; round++) {
    const picked = ['name: alpha'];
    for (let count = next() % 7; count > 0; count--) picked.push(lines[next() % lines.length]!);
    if (next() % 2) picked.sort(() => (next() % 3) - 1);
    const header = picked.join('\n');
    const name = skillFrontmatterName(document(header));
    if (name === null) continue;
    recognized++;
    assert.equal(serviceName(header), name, JSON.stringify(header));
  }
  assert.ok(recognized > 300, `only ${recognized} random headers were recognized`);
});
