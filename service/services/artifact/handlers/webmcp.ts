import { Ajv } from 'ajv';
import { Ajv2019 } from 'ajv/dist/2019.js';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { renderWebMcpSkill, type WebMcpBundle, type WebMcpToolDefinition } from '../webmcp.js';
import { InputError, keys, object, skillData, text } from '../validation.js';
import type { ArtifactHandler } from './types.js';

const MAX_TOOLS = 256;
const MAX_BUNDLE_BYTES = 1024 * 1024;
const MAX_JSON_DEPTH = 64;
const options = { strict: false, logger: false as const, validateFormats: false, ownProperties: true };
const draft7 = new Ajv(options);
const draft2019 = new Ajv2019(options);
const draft2020 = new Ajv2020(options);

// Validate metadata, not tool arguments: never compile site schemas, resolve refs, or fetch URLs.
function schema(value: unknown) {
  if (typeof value !== 'boolean' && !object(value)) throw new InputError('Invalid WebMCP schema');
  const dialect = object(value) ? value.$schema : undefined;
  const validator = dialect === undefined || dialect === 'https://json-schema.org/draft/2020-12/schema' ? draft2020
    : dialect === 'https://json-schema.org/draft/2019-09/schema' ? draft2019
    : dialect === 'http://json-schema.org/draft-07/schema#' || dialect === 'http://json-schema.org/draft-07/schema' ? draft7 : undefined;
  try {
    if (!validator || !validator.validateSchema(value)) throw new Error();
  } catch { throw new InputError('Invalid WebMCP schema'); }
}

function serializable(value: unknown, depth = 0, ancestors = new Set<object>()): void {
  if (depth > MAX_JSON_DEPTH) throw new InputError('WebMCP JSON is too deep');
  if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || text(value)) return;
  if (typeof value !== 'object' || value === null || ancestors.has(value) ||
      (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) throw new InputError('Invalid WebMCP JSON');
  ancestors.add(value);
  for (const [key, item] of Object.entries(value)) {
    if (!text(key)) throw new InputError('Invalid WebMCP JSON');
    serializable(item, depth + 1, ancestors);
  }
  ancestors.delete(value);
}

// Shared by the activation bundle validator and the live diff endpoint: one
// untrusted page-supplied tool definition, never cloned/executed here.
export function webMcpTool(value: unknown): WebMcpToolDefinition {
  serializable(value);
  if (!object(value) || !text(value.name) || !value.name.trim() || Buffer.byteLength(value.name) > 1024 || !text(value.description) ||
      Object.hasOwn(value, 'execute') || Object.hasOwn(value, 'window') || Object.hasOwn(value, 'source')) throw new InputError('Invalid WebMCP tool');
  if (Object.hasOwn(value, 'inputSchema')) schema(value.inputSchema);
  if (Object.hasOwn(value, 'outputSchema')) schema(value.outputSchema);
  return value as unknown as WebMcpToolDefinition;
}
export function webMcpBundle(value: unknown): WebMcpBundle {
  serializable(value);
  if (!object(value) || value.type !== 'webmcp' || !Array.isArray(value.tools)) throw new InputError('Invalid WebMCP bundle');
  keys(value, ['type', 'tools']);
  if (value.tools.length > MAX_TOOLS || Buffer.byteLength(JSON.stringify(value)) > MAX_BUNDLE_BYTES) throw new InputError('WebMCP bundle is too large');
  const names = new Set<string>();
  for (const raw of value.tools) {
    const tool = webMcpTool(raw);
    if (names.has(tool.name)) throw new InputError('Duplicate WebMCP tool name');
    names.add(tool.name);
  }
  return value as unknown as WebMcpBundle;
}
export function webMcpCatalogBundle(tools: WebMcpToolDefinition[]): WebMcpBundle {
  const bundle = { type: 'webmcp' as const, tools };
  if (Buffer.byteLength(JSON.stringify(bundle)) > MAX_BUNDLE_BYTES || tools.length > MAX_TOOLS) throw new InputError('WebMCP bundle is too large');
  return bundle;
}

export const webMcpHandler: ArtifactHandler = {
  directoryName: 'webmcp',
  parse(value) { return { type: 'webmcp', name: 'webmcp', personal: false, content: webMcpBundle(value) }; },
  upsert(incoming, previous, mode) {
    if (mode === 'replace' || !previous) return incoming;
    const tools = new Map(webMcpBundle(previous.content).tools.map(tool => [tool.name, tool]));
    for (const tool of webMcpBundle(incoming.content).tools) tools.set(tool.name, tool);
    // Limits apply to the resulting bundle, not just this PUT request.
    return { ...incoming, content: webMcpBundle({ type: 'webmcp', tools: [...tools.values()] }) };
  },
  render(content, context) {
    const { files } = renderWebMcpSkill(webMcpBundle(content), context);
    return { kind: 'tree', files, header: skillData(files).header };
  },
  isEmpty(content) { return webMcpBundle(content).tools.length === 0; },
  detail(content) { return { tools: webMcpBundle(content).tools }; },
};
