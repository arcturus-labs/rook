export type Capability = { type: 'skill'; name: string; path: string; files: Record<string, string> } | { type: 'llms_txt'; name: string; path: string; text: string };
export type EnvironmentList = Record<string, { type: 'skill' | 'llms_txt'; name: string; path: string; header?: string }[]>;
export interface EnvironmentDetail {
  environment_id: string;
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
export const listEnvironments = (signal: AbortSignal) => get<EnvironmentList>('/rook/environments?active=true&inactive=false', signal);
export const environmentDetail = (id: string, signal: AbortSignal) => get<EnvironmentDetail>(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`, signal);
