import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Environments } from '../environment/index.js';
import type { MaterializedFiles } from '../environment/files.js';
import { webMcpCatalogBundle } from '../artifact/handlers/webmcp.js';
import type { WebMcpToolDefinition } from '../artifact/webmcp.js';

export type WebMcpErrorCode = 'page_unavailable' | 'tool_unavailable' | 'invalid_input' | 'tool_error' | 'navigation' | 'timeout' | 'disconnect' | 'busy';
export interface WebMcpToolResult { isError: boolean; content: unknown }
/** HTTP response for the agent-facing call-tool route. Success is 200; Rook-
 *  or page-originated failures use error statuses from the saved brainstorming
 *  reference (mcp-http-error-mapping.md), keeping a structured error body. */
export interface WebMcpCallResponse { status: number; body: WebMcpToolResult }
const ERROR_HTTP: Record<WebMcpErrorCode, { status: number; retryable: boolean }> = {
  page_unavailable: { status: 503, retryable: true },
  tool_unavailable: { status: 404, retryable: false },
  invalid_input: { status: 422, retryable: false },
  tool_error: { status: 500, retryable: false },
  navigation: { status: 409, retryable: true },
  timeout: { status: 504, retryable: true },
  disconnect: { status: 503, retryable: true },
  busy: { status: 429, retryable: true },
};
const SITE_ERROR_HTTP: Record<string, { status: number; retryable: boolean }> = {
  INVALID_ARGUMENT: { status: 400, retryable: false },
  UNAUTHENTICATED: { status: 401, retryable: true },
  PERMISSION_DENIED: { status: 403, retryable: false },
  NOT_FOUND: { status: 404, retryable: false },
  METHOD_NOT_ALLOWED: { status: 405, retryable: false },
  CONFLICT: { status: 409, retryable: true },
  PRECONDITION_FAILED: { status: 412, retryable: true },
  UNPROCESSABLE_ENTITY: { status: 422, retryable: true },
  RATE_LIMITED: { status: 429, retryable: true },
  CANCELLED: { status: 499, retryable: false },
  INTERNAL_ERROR: { status: 500, retryable: false },
  NOT_IMPLEMENTED: { status: 501, retryable: false },
  BAD_GATEWAY: { status: 502, retryable: true },
  UNAVAILABLE: { status: 503, retryable: true },
  TIMEOUT: { status: 504, retryable: true },
};
function firstText(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (entry !== null && typeof entry === 'object') {
        const text = (entry as Record<string, unknown>).text;
        if (typeof text === 'string' && text) return text;
      }
    }
  }
  return undefined;
}
/** Map a structured call result to an HTTP status plus the structured body.
 *  Keep transport errors distinguishable from a tool that ran and failed:
 *  Rook reports its own `code`, page-executed failures keep the site payload. */
export function callToolResponse(result: WebMcpToolResult): WebMcpCallResponse {
  if (!result.isError) return { status: 200, body: result };
  const content = result.content;
  if (content !== null && typeof content === 'object' && !Array.isArray(content)) {
    const record = content as Record<string, unknown>;
    if (typeof record.code === 'string' && typeof record.message === 'string' && record.code in ERROR_HTTP) {
      const mapping = ERROR_HTTP[record.code as WebMcpErrorCode];
      return { status: mapping.status, body: { isError: true, content: { code: record.code, message: record.message, httpStatus: mapping.status, retryable: mapping.retryable } } };
    }
    const structured = record.structuredContent !== null && typeof record.structuredContent === 'object' && !Array.isArray(record.structuredContent)
      ? record.structuredContent as Record<string, unknown> : undefined;
    const siteCode = typeof structured?.code === 'string' ? structured.code
      : typeof record.code === 'string' ? record.code : undefined;
    const siteText = firstText(record.content) ?? (typeof record.message === 'string' ? record.message : undefined)
      ?? (typeof structured?.message === 'string' ? structured.message : undefined);
    const exact = siteCode !== undefined ? SITE_ERROR_HTTP[siteCode] ?? SITE_ERROR_HTTP[siteCode.toUpperCase()] : undefined;
    const mapping = exact ?? { status: 500, retryable: false };
    return {
      status: mapping.status,
      body: {
        isError: true,
        content: {
          code: siteCode ?? 'tool_error',
          message: siteText ?? 'The page tool returned an error.',
          httpStatus: mapping.status,
          retryable: mapping.retryable,
          pageContent: record.content,
          structuredContent: structured,
        },
      },
    };
  }
  return { status: 500, body: { isError: true, content: { code: 'tool_error', message: 'The page tool returned an error.', httpStatus: 500, retryable: false } } };
}
export type PendingExecution = { ok: true; value: string } | { ok: false; error: { code: WebMcpErrorCode; message: string } };
export interface SseSink { write(chunk: string): boolean; end(): void; on(event: 'close', listener: () => void): void }
interface Owner { token: string; sink?: SseSink; timer: ReturnType<typeof setTimeout>; revision: number; catalog: Map<string, WebMcpToolDefinition> }
interface PendingCall { token: string; timer: ReturnType<typeof setTimeout>; settle: (result: PendingExecution) => void }
export type DiffOutcome = 'ok' | 'stale_document' | 'stale_revision' | 'revision_gap' | 'too_large';
export const WEBMCP_TOOLS_PATH = '/rook/webmcp/tools';
export const WEBMCP_EVENTS_PATH = '/rook/webmcp/events';
export const WEBMCP_RESULT_PATH = '/rook/webmcp/result';
export function errorResult(code: WebMcpErrorCode, message: string): WebMcpToolResult { return { isError: true, content: { code, message } }; }
export function structureResult(result: PendingExecution): WebMcpToolResult {
  if (!result.ok) return errorResult(result.error.code, result.error.message);
  let content: unknown = result.value;
  try { content = JSON.parse(result.value); } catch { /* Native primitive results can be opaque strings. */ }
  return { isError: content !== null && typeof content === 'object' && (content as Record<string, unknown>).isError === true, content };
}

// Registrations are issued only to the privileged observer route. Each reconnect
// gets a new bearer token; pending actions belong to that connection, never replay.
export class WebMcpGateway {
  private owners = new Map<string, Owner>();
  private pending = new Map<string, PendingCall>();
  private disconnects = 0;
  private timeouts = 0;
  constructor(private environments: Environments, private files: MaterializedFiles, private log: FastifyBaseLogger,
    private heartbeatMs = 15_000, private callTimeoutMs = 30_000, private maxPending = 128) {}

  register(id: string): string | undefined {
    if (!this.owners.has(id) && this.owners.size >= 256) return undefined;
    this.release(id, 'navigation');
    const token = randomUUID();
    const timer = setTimeout(() => this.release(id, 'disconnect'), 60_000);
    timer.unref();
    // A fresh registration always starts from an empty catalog; the document
    // resends everything it currently has as its first diff (all "added").
    this.owners.set(id, { token, timer, revision: 0, catalog: new Map() });
    this.files.removeWebMcp(id);
    // A later successful call can refresh presence exactly like any other
    // capability's; this stores no artifact content, just the bare identity.
    this.environments.ensureKnown(id);
    this.log.info({ operation: 'webmcp.owner', outcome: 'registered' }, 'WebMCP owner registered');
    return token;
  }
  // Observer-computed diff, fenced by a strictly incrementing per-session revision.
  // Stale/duplicate messages are rejected without side effects; a detected gap
  // (a missed message) invalidates the session instead of applying a partial,
  // possibly-corrupt catalog, forcing the document to re-register from empty.
  applyDiff(id: string, token: string, revision: number, added: WebMcpToolDefinition[], updated: WebMcpToolDefinition[], removed: string[], log: FastifyBaseLogger): DiffOutcome {
    const owner = this.owners.get(id);
    if (!owner || owner.token !== token) return 'stale_document';
    if (revision <= owner.revision) return 'stale_revision';
    if (revision > owner.revision + 1) { this.release(id, 'navigation'); return 'revision_gap'; }
    const catalog = new Map(owner.catalog);
    for (const name of removed) catalog.delete(name);
    for (const tool of [...added, ...updated]) catalog.set(tool.name, tool);
    let bundle;
    try { bundle = webMcpCatalogBundle([...catalog.values()]); } catch { return 'too_large'; }
    owner.catalog = catalog;
    owner.revision = revision;
    // Disposable projection only: never a SQLite write, just the generated tree
    // rebuilt from (or removed for) the current in-memory catalog.
    this.files.materialize(id, [{ type: 'webmcp', name: 'webmcp', personal: false, content: bundle }], log);
    return 'ok';
  }
  // Current live tools merged into list/detail; undefined when there is no live
  // owner document at all (distinct from an owner with an empty catalog).
  capability(id: string, detailed: boolean): Record<string, unknown> | undefined {
    const owner = this.owners.get(id);
    if (!owner) return undefined;
    const artifact = { type: 'webmcp' as const, name: 'webmcp', personal: false, content: webMcpCatalogBundle([...owner.catalog.values()]) };
    return this.files.capability(id, artifact, detailed);
  }
  isCurrent(id: string, token: string): boolean { return this.owners.get(id)?.token === token; }
  connect(id: string, token: string, sink: SseSink): boolean {
    const owner = this.owners.get(id);
    if (!owner || owner.token !== token || owner.sink) return false;
    clearTimeout(owner.timer);
    owner.sink = sink;
    owner.timer = setInterval(() => {
      try { if (!sink.write('event: heartbeat\ndata: {}\n\n')) this.release(id, 'disconnect'); }
      catch { this.release(id, 'disconnect'); }
    }, this.heartbeatMs);
    owner.timer.unref();
    sink.on('close', () => { if (this.owners.get(id) === owner) this.release(id, 'disconnect'); });
    return true;
  }
  release(id: string, code: 'navigation' | 'disconnect' = 'navigation'): void {
    const owner = this.owners.get(id);
    if (!owner) return;
    this.owners.delete(id);
    clearTimeout(owner.timer);
    for (const [callId, call] of this.pending) {
      if (call.token !== owner.token) continue;
      clearTimeout(call.timer);
      this.pending.delete(callId);
      call.settle({ ok: false, error: { code, message: 'The owner document or connection was lost. The action may already have run; do not automatically retry.' } });
    }
    try { owner.sink?.end(); } catch { /* Already closed. */ }
    // The session is gone: its generated projection must not outlive it.
    this.files.removeWebMcp(id);
    this.log.info({ operation: 'webmcp.connection', outcome: code, disconnects: ++this.disconnects }, 'WebMCP connection released');
  }
  async callTool(id: string, name: string, args: unknown, registrationId?: string): Promise<WebMcpToolResult> {
    const owner = this.owners.get(id);
    if (!owner?.sink) return errorResult('page_unavailable', 'No live owner page connection. Saved capabilities do not imply a page is available.');
    const tool = owner.catalog.get(name);
    if (!tool || !registrationId || tool.registration_id !== registrationId) return errorResult('tool_unavailable', 'The exact tool registration is unavailable. Refresh live definitions before making a new call; do not replay the old invocation.');
    if (this.pending.size >= this.maxPending) return errorResult('busy', 'The service has too many pending tool calls.');
    const callId = randomUUID();
    const result = await new Promise<PendingExecution>(settle => {
      const timer = setTimeout(() => {
        this.pending.delete(callId);
        this.log.info({ operation: 'webmcp.call', outcome: 'timeout', timeouts: ++this.timeouts }, 'WebMCP call timed out');
        settle({ ok: false, error: { code: 'timeout', message: 'The tool call timed out. A side effect may already have occurred; timeout does not imply rollback. Do not automatically retry.' } });
      }, this.callTimeoutMs);
      this.pending.set(callId, { token: owner.token, timer, settle });
      try {
        // revision fences the dispatch against the document's own retained handle
        // map: a document that has since moved to a newer revision must refuse to
        // execute using a handle from this (now superseded) revision.
        if (!owner.sink!.write(`event: call\ndata: ${JSON.stringify({ call_id: callId, tool_name: name, registration_id: registrationId, args, revision: owner.revision, deadline: Date.now() + this.callTimeoutMs })}\n\n`)) this.release(id, 'disconnect');
      } catch { this.release(id, 'disconnect'); }
    });
    const structured = structureResult(result);
    if (!structured.isError) this.environments.refreshPresence(id, this.log);
    return structured;
  }
  resolve(callId: string, token: string, result: PendingExecution): boolean {
    const call = this.pending.get(callId);
    if (!call || call.token !== token) return false;
    clearTimeout(call.timer);
    this.pending.delete(callId);
    call.settle(result);
    return true;
  }
  shutdown(): void { for (const id of this.owners.keys()) this.release(id, 'disconnect'); }
}
