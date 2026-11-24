import type { FastifyInstance } from 'fastify';
import { InputError, environmentId, keys, object, text } from '../../services/environment/validation.js';
import { WEBMCP_CALL_TOOL_PATH } from '../../services/artifact/webmcp.js';
import { webMcpTool } from '../../services/artifact/handlers/webmcp.js';
import type { WebMcpToolDefinition } from '../../services/artifact/webmcp.js';
import { WebMcpGateway, callToolResponse, WEBMCP_EVENTS_PATH, WEBMCP_RESULT_PATH, WEBMCP_TOOLS_PATH, type PendingExecution, type SseSink, type WebMcpErrorCode } from '../../services/webmcp/gateway.js';

// Only the token-protected page transport is cross-origin. Registration is an
// extension/background operation; invocation is local-agent-only, not a web API.
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

function fields(value: unknown, allowed: string[]) {
  if (!object(value)) throw new InputError('Expected an object');
  keys(value, allowed);
  return value;
}

function documentToken(value: unknown): string {
  if (!text(value) || !value.trim() || Buffer.byteLength(value) > 256) throw new InputError('Invalid document_token');
  return value;
}

function toolName(value: unknown): string {
  if (!text(value) || !value.trim() || /[\x00-\x1f\x7f]/.test(value) || Buffer.byteLength(value) > 1024) throw new InputError('Invalid tool_name');
  return value;
}

const MAX_DIFF_ENTRIES = 256;
function toolDefinitions(value: unknown): WebMcpToolDefinition[] {
  if (!Array.isArray(value) || value.length > MAX_DIFF_ENTRIES) throw new InputError('Invalid WebMCP diff');
  return value.map(raw => {
    const tool = webMcpTool(raw);
    if (!text(tool.registration_id) || !tool.registration_id || tool.registration_id.length > 128) throw new InputError('Invalid registration_id');
    return tool;
  });
}
function removedNames(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > MAX_DIFF_ENTRIES) throw new InputError('Invalid WebMCP diff');
  return value.map(toolName);
}
function wholeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > Number.MAX_SAFE_INTEGER) throw new InputError('Invalid revision');
  return value;
}
// Ambiguous overlap between the three parts of one diff is rejected outright
// rather than picking a winner the document did not actually intend.
function disjointDiff(added: WebMcpToolDefinition[], updated: WebMcpToolDefinition[], removed: string[]) {
  const names = new Set<string>();
  for (const tool of [...added, ...updated]) {
    if (names.has(tool.name)) throw new InputError('Invalid WebMCP diff');
    names.add(tool.name);
  }
  for (const name of removed) {
    if (names.has(name)) throw new InputError('Invalid WebMCP diff');
    names.add(name);
  }
}

const ERROR_CODES: WebMcpErrorCode[] = ['page_unavailable', 'tool_unavailable', 'invalid_input', 'tool_error', 'navigation', 'timeout', 'disconnect'];
function isErrorCode(value: unknown): value is WebMcpErrorCode {
  return typeof value === 'string' && (ERROR_CODES as string[]).includes(value);
}

function parseResult(value: unknown): PendingExecution {
  if (!object(value)) throw new InputError('Invalid result');
  keys(value, ['ok', 'value', 'error']);
  if (value.ok === true) {
    if (!text(value.value)) throw new InputError('Invalid result');
    return { ok: true, value: value.value };
  }
  if (value.ok === false) {
    if (!object(value.error) || !isErrorCode(value.error.code) || !text(value.error.message)) throw new InputError('Invalid result');
    return { ok: false, error: { code: value.error.code, message: value.error.message } };
  }
  throw new InputError('Invalid result');
}

export function webMcpRoutes(app: FastifyInstance, gateway: WebMcpGateway) {
  app.addHook('onRequest', async (request, reply) => {
    const path = request.routeOptions.url ?? (request.raw.url ?? '').split('?')[0]!;
    if (!path.startsWith('/rook/webmcp/')) return;
    // Also reject browser no-cors/form requests, not just preflights. Host check
    // prevents DNS rebinding to a loopback listener under an attacker hostname.
    if (!/^127\.0\.0\.1(?::[0-9]+)?$/.test(request.headers.host ?? '')) return reply.code(403).send();
    const origin = request.headers.origin;
    const privileged = path === WEBMCP_CALL_TOOL_PATH || path === '/rook/webmcp/register' || path === '/rook/webmcp/release';
    if (privileged) {
      const extension = path !== WEBMCP_CALL_TOOL_PATH && /^chrome-extension:\/\/[a-p]{32}$/.test(origin ?? '');
      if ((origin && !extension) || (request.headers['sec-fetch-site'] && !extension)) return reply.code(403).send();
      return;
    }
    for (const [name, value] of Object.entries(CORS_HEADERS)) reply.header(name, value);
    if (request.method === 'OPTIONS') return reply.code(204).send();
  });
  app.post('/rook/webmcp/register', async (request, reply) => {
    const body = fields(request.body, ['environment_id']);
    const id = environmentId(body.environment_id);
    if (!id.startsWith('web:')) throw new InputError('Expected web environment');
    const token = gateway.register(id);
    if (!token) return reply.code(503).send();
    return { document_token: token };
  });
  app.post('/rook/webmcp/release', async (request, reply) => {
    const body = fields(request.body, ['environment_id', 'document_token']);
    const id = environmentId(body.environment_id);
    if (!gateway.isCurrent(id, documentToken(body.document_token))) return reply.code(409).send();
    gateway.release(id);
    return reply.code(204).send();
  });

  // Observer-computed diff: added/updated tool definitions and removed names,
  // fenced by a strictly incrementing per-session revision. Never a presence change.
  app.put(WEBMCP_TOOLS_PATH, async (request, reply) => {
    const body = fields(request.body, ['environment_id', 'document_token', 'revision', 'added', 'updated', 'removed']);
    const id = environmentId(body.environment_id);
    const token = documentToken(body.document_token);
    const revision = wholeNumber(body.revision);
    const added = toolDefinitions(body.added ?? []);
    const updated = toolDefinitions(body.updated ?? []);
    const removed = removedNames(body.removed ?? []);
    disjointDiff(added, updated, removed);
    const outcome = gateway.applyDiff(id, token, revision, added, updated, removed, request.log);
    if (outcome === 'stale_document') return reply.code(409).send({ error: { code: 'STALE_DOCUMENT', message: 'Document is not the current owner' } });
    if (outcome === 'stale_revision') return reply.code(409).send({ error: { code: 'STALE_REVISION', message: 'Revision was already applied' } });
    if (outcome === 'revision_gap') return reply.code(409).send({ error: { code: 'REVISION_GAP', message: 'A revision was missed; re-register' } });
    if (outcome === 'too_large') throw new InputError('WebMCP catalog is too large');
    return reply.code(204).send();
  });

  // Extension-held SSE dispatch channel. The worker forwards over a document
  // Port; Port loss aborts fetch, and the document reconnects with a fresh token.
  app.get(WEBMCP_EVENTS_PATH, (request, reply) => {
    const query = fields(request.query, ['environment_id', 'document_token']);
    const id = environmentId(query.environment_id);
    const token = documentToken(query.document_token);
    if (!gateway.isCurrent(id, token)) return reply.code(409).send();
    reply.hijack();
    const raw = reply.raw;
    raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      'connection': 'keep-alive',
      ...CORS_HEADERS,
    });
    const sink = raw as unknown as SseSink;
    if (!gateway.connect(id, token, sink)) { raw.end(); return; }
    sink.write(`event: ready\ndata: ${JSON.stringify({ document_token: token })}\n\n`);
  });

  // Tool result correlation. Duplicate, late, forged or wrong-document results
  // are rejected without touching the pending-call map.
  app.post(WEBMCP_RESULT_PATH, async (request, reply) => {
    const body = fields(request.body, ['call_id', 'document_token', 'result']);
    if (!text(body.call_id) || Buffer.byteLength(body.call_id) > 128) throw new InputError('Invalid call_id');
    const token = documentToken(body.document_token);
    const result = parseResult(body.result);
    if (!gateway.resolve(body.call_id, token, result)) {
      return reply.code(409).send({ error: { code: 'UNKNOWN_CALL', message: 'Unknown, duplicate or stale tool call' } });
    }
    return reply.code(204).send();
  });

  // Agent-facing invocation. Malformed protocol requests are HTTP validation
  // errors; call outcomes use HTTP statuses with structured error bodies.
  app.post(WEBMCP_CALL_TOOL_PATH, async (request, reply) => {
    const body = fields(request.body, ['environment_id', 'tool_name', 'registration_id', 'args']);
    const id = environmentId(body.environment_id);
    const name = toolName(body.tool_name);
    const args = body.args === undefined ? {} : body.args;
    if (!object(args)) throw new InputError('args must be an object');
    const response = callToolResponse(await gateway.callTool(id, name, args, text(body.registration_id) ? body.registration_id : undefined));
    return reply.code(response.status).send(response.body);
  });
}
