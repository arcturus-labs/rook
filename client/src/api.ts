export type SkillCapability = { type: 'skill'; name: string; path: string; files: Record<string, string> };
export type LlmsCapability = { type: 'llms_txt'; name: string; path: string; text: string };
// One bundle per page/environment; detail carries raw tools, list carries the generated header.
// tools stays unknown at the boundary: the server may add descriptive fields, and malformed
// entries must render as degraded rows rather than crash the view.
export type WebMcpCapability = { type: 'webmcp'; name: string; path: string; header?: string; tools?: unknown };
export type AgentsMdCapability = { type: 'agents_md'; name: string; path: string; text: string };
// Like WebMCP, generated text/header exists only in list/filesystem, not detail.
// Keep source facts unknown at the boundary so malformed entries can degrade safely.
export type AppleScriptCapability = { type: 'applescript'; name: string; path: string; application_name?: string; sources?: unknown };
export type Capability = SkillCapability | LlmsCapability | WebMcpCapability | AgentsMdCapability | AppleScriptCapability;
// The service returns recently active environments as an array, most recently activated first.
export interface EnvironmentSummary {
  environment_id: string;
  last_activated_at: number;
  capabilities: { type: Capability['type']; name: string; path: string; header?: string }[];
}
export interface EnvironmentDetail {
  environment_id: string;
  last_activated_at: number | null;
  capabilities: Capability[];
  reminders: { name: string; personal: boolean; text: string; path: string }[];
  metadata: Record<string, unknown>;
}
export class ApiError extends Error {
  constructor(public status: number | null, public requestId: string | null) { super('API request failed'); }
}
export function diagnostic(operation: 'list' | 'detail' | 'render' | 'startup', outcome: 'failure' | 'recovery' | 'success', error?: unknown) {
  const details = { component: 'rook.client', operation, outcome, ...(error instanceof ApiError ? { status: error.status, requestId: error.requestId } : {}) };
  (outcome === 'failure' ? console.error : console.info)(JSON.stringify(details));
}
async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  let response: Response;
  try { response = await fetch(path, { signal, headers: { accept: 'application/json' } }); }
  catch (error) { if (signal.aborted) throw error; throw new ApiError(null, null); }
  const id = response.headers.get('x-request-id');
  const requestId = id && /^[a-zA-Z0-9-]{1,100}$/.test(id) ? id : null;
  if (!response.ok) throw new ApiError(response.status, requestId);
  try { return await response.json() as T; } catch { throw new ApiError(response.status, requestId); }
}
export const listEnvironments = (signal: AbortSignal) => get<EnvironmentSummary[]>('/rook/environments', signal);
export const environmentDetail = (id: string, signal: AbortSignal) => get<EnvironmentDetail>(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`, signal);
