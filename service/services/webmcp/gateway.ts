import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Environments } from '../environment/index.js';

export type WebMcpErrorCode = 'page_unavailable' | 'tool_unavailable' | 'invalid_input' | 'tool_error' | 'navigation' | 'timeout' | 'disconnect' | 'busy';
export interface WebMcpToolResult { isError: boolean; content: unknown }
export type PendingExecution = { ok: true; value: string } | { ok: false; error: { code: WebMcpErrorCode; message: string } };
export interface SseSink { write(chunk: string): boolean; end(): void; on(event: 'close', listener: () => void): void }
interface Owner { token: string; sink?: SseSink; timer: ReturnType<typeof setTimeout> }
interface PendingCall { token: string; timer: ReturnType<typeof setTimeout>; settle: (result: PendingExecution) => void }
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
  constructor(private environments: Environments, private log: FastifyBaseLogger,
    private heartbeatMs = 15_000, private callTimeoutMs = 30_000, private maxPending = 128) {}

  register(id: string): string | undefined {
    if (!this.owners.has(id) && this.owners.size >= 256) return undefined;
    this.release(id, 'navigation');
    const token = randomUUID();
    const timer = setTimeout(() => this.release(id, 'disconnect'), 60_000);
    timer.unref();
    this.owners.set(id, { token, timer });
    this.log.info({ operation: 'webmcp.owner', outcome: 'registered' }, 'WebMCP owner registered');
    return token;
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
    this.log.info({ operation: 'webmcp.connection', outcome: code, disconnects: ++this.disconnects }, 'WebMCP connection released');
  }
  async callTool(id: string, name: string, args: unknown): Promise<WebMcpToolResult> {
    const owner = this.owners.get(id);
    if (!owner?.sink) return errorResult('page_unavailable', 'No live owner page connection. Saved capabilities do not imply a page is available.');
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
        if (!owner.sink!.write(`event: call\ndata: ${JSON.stringify({ call_id: callId, tool_name: name, args, deadline: Date.now() + this.callTimeoutMs })}\n\n`)) this.release(id, 'disconnect');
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
