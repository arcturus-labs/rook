import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseDocument } from 'yaml';
import { renderWebMcpSkill, type WebMcpBundle, type WebMcpToolDefinition } from '../services/artifact/webmcp.js';
import { skillData } from '../services/environment/validation.js';

const fixtureRoot = fileURLToPath(new URL('./fixtures/webmcp/', import.meta.url));
const bundle = JSON.parse(readFileSync(join(fixtureRoot, 'raw.json'), 'utf8')) as WebMcpBundle;
const context = { environmentId: 'web:fixture.local/catalog', serviceOrigin: 'http://127.0.0.1:17665' };
const tool = (name: string): WebMcpToolDefinition => ({ name, description: 'A tool', inputSchema: { type: 'object', properties: {} } });

function goldenFiles(): Record<string, string> {
  const root = join(fixtureRoot, 'generated');
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const path = join(entry.parentPath, entry.name);
      return [path.slice(root.length + 1), readFileSync(path, 'utf8')];
    }));
}
function commands(skill: string): string[] {
  return [...skill.matchAll(/```sh\n([\s\S]*?)\n```/g)].map(match => match[1]!);
}
function captureCurl(command: string): { args: string[]; body: string } {
  // No server or filesystem writes: execute the actual generated shell with a curl stub.
  const script = `curl() { '${process.execPath}' -e 'console.log(JSON.stringify({args:process.argv.slice(1),body:require("node:fs").readFileSync(0,"utf8")}))' -- "$@"; }\n${command}`;
  const result = spawnSync('/bin/sh', ['-c', script], { encoding: 'utf8' });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

test('webmcp renderer matches readable golden files and existing skill validation', () => {
  const result = renderWebMcpSkill(bundle, context);
  assert.deepEqual(result.files, goldenFiles());
  const { name, header } = skillData(result.files);
  assert.equal(name, 'webmcp');
  const yaml = parseDocument(header);
  assert.deepEqual(yaml.errors, []);
  assert.deepEqual(yaml.warnings, []);
  assert.equal(yaml.toJS().description, 'Use the live page WebMCP tools for web:fixture.local/catalog.');
  assert.match(result.files['SKILL.md']!, /required.*optional/);
  assert.match(result.files['SKILL.md']!, /isError/);
  assert.match(result.files['SKILL.md']!, /current live owner document/);
  assert.match(result.files['SKILL.md']!, /Never automatically retry/);
});

test('webmcp renderer preserves complete schemas, local references and descriptive fields', () => {
  const { files } = renderWebMcpSkill(bundle, context);
  const sorted = [...bundle.tools].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  for (const [index, definition] of sorted.entries()) {
    assert.deepEqual(JSON.parse(files[`references/tool-${index + 1}.json`]!), definition);
    assert.deepEqual(JSON.parse(files[`references/tool-${index + 1}.input-schema.json`]!), definition.inputSchema);
  }
  assert.match(files['references/tool-1.input-schema.json']!, /"\$ref": "#\/\$defs\/query"/);
  for (const match of files['SKILL.md']!.matchAll(/\]\((references\/[^)]+)\)/g)) assert.ok(files[match[1]!]);
});

test('webmcp renderer is independent of tool/object-key order and does not mutate input', () => {
  const reorder = (value: any): any => Array.isArray(value) ? value.map(reorder) : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reorder(item)])) : value;
  const freeze = (value: any): void => {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  };
  const original = JSON.stringify(bundle);
  freeze(bundle);
  const reordered = reorder(bundle) as WebMcpBundle;
  reordered.tools.reverse();
  assert.deepEqual(renderWebMcpSkill(bundle, context), renderWebMcpSkill(reordered, context));
  assert.equal(JSON.stringify(bundle), original);
});

test('webmcp renderer handles empty bundles, removed tools and changed definitions without stale files', () => {
  const empty = renderWebMcpSkill({ type: 'webmcp', tools: [] }, context);
  assert.deepEqual(Object.keys(empty.files), ['SKILL.md']);
  assert.match(empty.files['SKILL.md']!, /No tools/);
  assert.deepEqual(commands(empty.files['SKILL.md']!), []);
  const changed = structuredClone(bundle);
  changed.tools.splice(0, 1);
  changed.tools[0]!.description = 'Changed description';
  changed.tools[0]!.inputSchema = { type: 'object', required: ['new_argument'] };
  const output = renderWebMcpSkill(changed, context);
  assert.equal(Object.keys(output.files).length, 3);
  assert.match(output.files['SKILL.md']!, /Changed description/);
  assert.deepEqual(JSON.parse(output.files['references/tool-1.input-schema.json']!), changed.tools[0]!.inputSchema);
  assert.notDeepEqual(output, renderWebMcpSkill(bundle, context));
});

test('webmcp renderer keeps environment/tool identity exact and shell, YAML and Markdown data inert', () => {
  const unsafe = "é雪'\"`$(printf INJECTED >&2)\nROOK_WEBMCP_REQUEST\n```\n---\n<script>&\\\u0000\u0085\u2028";
  const definition = { ...tool(unsafe), description: unsafe, annotations: { title: unsafe } };
  const { files } = renderWebMcpSkill({ type: 'webmcp', tools: [definition] }, { ...context, environmentId: unsafe });
  const header = /^---\n([\s\S]*?)\n---\n/.exec(files['SKILL.md']!)![1]!;
  const parsed = parseDocument(header);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parsed.warnings, []);
  assert.equal(parsed.toJS().description, `Use the live page WebMCP tools for ${unsafe}.`);
  assert.deepEqual(JSON.parse(files['references/tool-1.json']!), definition);
  const snippets = commands(files['SKILL.md']!);
  assert.equal(snippets.length, 1);
  const request = captureCurl(snippets[0]!);
  assert.deepEqual(JSON.parse(request.body), { environment_id: unsafe, tool_name: unsafe, args: {} });
  assert.deepEqual(request.args, ['--silent', '--show-error', '--fail-with-body', '--request', 'POST', 'http://127.0.0.1:17665/rook/webmcp/call-tool', '--header', 'Content-Type: application/json', '--data-binary', '@-']);
  // Site data cannot produce a new Markdown heading, fence, HTML block or heredoc terminator.
  assert.ok(!files['SKILL.md']!.includes('\n<script>'));
  assert.equal(files['SKILL.md']!.split('\nROOK_WEBMCP_REQUEST\n').length, 2);
});

test('webmcp renderer uses collision-free bounded paths rather than site-provided names', () => {
  const names = ['a', 'A', 'é', 'e\u0301', '../SKILL.md', 'SKILL.md', '__proto__', 'references/tool-1.json', 'x'.repeat(1000), 'a\\b', '/root'];
  const { files } = renderWebMcpSkill({ type: 'webmcp', tools: names.map(tool) }, context);
  const paths = Object.keys(files);
  assert.equal(paths.length, 1 + 2 * names.length);
  assert.equal(new Set(paths.map(path => path.normalize('NFC').toLowerCase())).size, paths.length);
  assert.ok(paths.every(path => path === 'SKILL.md' || /^references\/tool-\d+(\.input-schema)?\.json$/.test(path)));
  skillData(files);
  const actual = Object.entries(files).filter(([path]) => /^references\/tool-\d+\.json$/.test(path)).map(([, value]) => JSON.parse(value).name);
  assert.deepEqual(new Set(actual), new Set(names));
  assert.throws(() => renderWebMcpSkill({ type: 'webmcp', tools: [tool('same'), tool('same')] }, context), /Duplicate WebMCP tool name/);
});

test('webmcp renderer uses the configured loopback origin and rejects unsafe origins', () => {
  const { files } = renderWebMcpSkill(bundle, { ...context, serviceOrigin: 'http://127.0.0.1:27665/' });
  assert.match(files['SKILL.md']!, /http:\/\/127\.0\.0\.1:27665\/rook\/webmcp\/call-tool/);
  assert.ok(!files['SKILL.md']!.includes(':17665'));
  for (const serviceOrigin of ['https://example.com', 'http://127.0.0.1:17665/path', 'http://user:pass@127.0.0.1:17665', 'http://127.0.0.1:17665/?x=1', 'http://127.0.0.1:17665/#x', "http://127.0.0.1:17665/'$(id)", 'not a url']) {
    assert.throws(() => renderWebMcpSkill(bundle, { ...context, serviceOrigin }), /Invalid WebMCP service origin/);
  }
});

test('webmcp renderer preserves absent/boolean schemas, external refs and array order without inventing arguments', () => {
  const tools: WebMcpToolDefinition[] = [
    { name: 'absent', description: 'No schema provided' },
    { name: 'boolean', description: 'Boolean schema', inputSchema: false },
    { name: 'external', description: 'External reference', inputSchema: { $ref: 'https://example.invalid/schema', examples: ['second', 'first'] } },
  ];
  const { files } = renderWebMcpSkill({ type: 'webmcp', tools }, context);
  assert.equal(files['references/tool-1.input-schema.json'], undefined);
  assert.match(files['SKILL.md']!, /No input schema supplied/);
  assert.equal(JSON.parse(files['references/tool-2.input-schema.json']!), false);
  assert.deepEqual(JSON.parse(files['references/tool-3.input-schema.json']!), tools[2]!.inputSchema);
  for (const command of commands(files['SKILL.md']!)) assert.deepEqual(JSON.parse(captureCurl(command).body).args, {});
});
