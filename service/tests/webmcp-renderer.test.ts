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
const tool = (name: string): WebMcpToolDefinition => ({ name, description: 'A tool', registration_id: 'registration', inputSchema: { type: 'object', properties: {} } });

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
  assert.deepEqual(Object.keys(files), ['SKILL.md']);
  const sorted = [...bundle.tools].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const fences = [...files['SKILL.md']!.matchAll(/```json\n([\s\S]*?)\n```/g)].map(match => JSON.parse(match[1]!));
  assert.deepEqual(new Map(fences.map((definition: any) => [definition.name, definition])), new Map(sorted.map(definition => [definition.name, definition])));
  assert.match(files['SKILL.md']!, /"\$ref": "#\/\$defs\/query"/);
  assert.ok(!/\]\(references\/[^)]+\)/.test(files['SKILL.md']!));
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
  assert.deepEqual(Object.keys(output.files), ['SKILL.md']);
  assert.match(output.files['SKILL.md']!, /Changed description/);
  assert.match(output.files['SKILL.md']!, /new_argument/);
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
  assert.match(files['SKILL.md']!, /"annotations":/);
  const snippets = commands(files['SKILL.md']!);
  assert.equal(snippets.length, 1);
  const request = captureCurl(snippets[0]!);
  assert.deepEqual(JSON.parse(request.body), { environment_id: unsafe, tool_name: unsafe, registration_id: 'registration', args: {} });
  assert.deepEqual(Object.keys(JSON.parse(request.body)), ['environment_id', 'tool_name', 'registration_id', 'args']);
  assert.deepEqual(request.args, ['--silent', '--show-error', '--fail-with-body', '--request', 'POST', 'http://127.0.0.1:17665/rook/webmcp/call-tool', '--header', 'Content-Type: application/json', '--data-binary', '@-']);
  // Site data cannot produce a new Markdown heading, fence, HTML block or heredoc terminator.
  assert.ok(!files['SKILL.md']!.includes('\n<script>'));
  assert.equal(files['SKILL.md']!.split('\nROOK_WEBMCP_REQUEST\n').length, 2);
});

test('webmcp renderer emits a single SKILL.md with tool-name sections and ordered request fields', () => {
  const names = ['a', 'A', 'é', 'e\u0301', '../SKILL.md', 'SKILL.md', '__proto__', 'references/tool-1.json', 'x'.repeat(1000), 'a\\b', '/root'];
  const { files } = renderWebMcpSkill({ type: 'webmcp', tools: names.map(tool) }, context);
  assert.deepEqual(Object.keys(files), ['SKILL.md']);
  assert.match(files['SKILL.md']!, /### `a`/);
  assert.ok(!/### Tool \d+/.test(files['SKILL.md']!));
  assert.ok(!/\]\(references\//.test(files['SKILL.md']!));
  skillData(files);
  const bodies = commands(files['SKILL.md']!).map(command => JSON.parse(captureCurl(command).body));
  assert.equal(bodies.length, names.length);
  for (const body of bodies) assert.deepEqual(Object.keys(body), ['environment_id', 'tool_name', 'registration_id', 'args']);
  assert.deepEqual(new Set(bodies.map(body => body.tool_name)), new Set(names));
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
    { name: 'absent', registration_id: 'absent-registration', description: 'No schema provided' },
    { name: 'boolean', registration_id: 'boolean-registration', description: 'Boolean schema', inputSchema: false },
    { name: 'external', registration_id: 'external-registration', description: 'External reference', inputSchema: { $ref: 'https://example.invalid/schema', examples: ['second', 'first'] } },
  ];
  const { files } = renderWebMcpSkill({ type: 'webmcp', tools }, context);
  assert.deepEqual(Object.keys(files), ['SKILL.md']);
  assert.match(files['SKILL.md']!, /### `absent`[\s\S]*?No input schema supplied/);
  assert.match(files['SKILL.md']!, /"inputSchema": false/);
  assert.match(files['SKILL.md']!, /"examples": \[\n      "second",\n      "first"\n    \]/);
  for (const command of commands(files['SKILL.md']!)) {
    const body = JSON.parse(captureCurl(command).body);
    assert.deepEqual(Object.keys(body), ['environment_id', 'tool_name', 'registration_id', 'args']);
    assert.deepEqual(body.args, {});
  }
});
