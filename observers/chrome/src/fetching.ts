import { defaults, type Capability } from './core.js';

export const probeTimeoutMs = 5000;
// Total time one probe module may spend on one hierarchy level, including every
// follow-up request it makes. A level reports once its own probes finish, so
// this is also the longest a stalled publisher can delay that level's report.
export const probeBudgetMs = 10_000;
export type ProbeLog = (event: string, outcome: string) => void;
// What a probe module needs from the browser: how to fetch, where to report
// content-free diagnostics, which loopback origin belongs to Rook itself, and
// whether Chrome has granted access to an origin the probe did not start from.
export interface ProbeContext { fetcher: typeof fetch; log: ProbeLog; servicePort: number; permitted: (origin: string) => Promise<boolean>; budgetMs: number }
export interface ProbeOptions { servicePort?: number; permitted?: (origin: string) => Promise<boolean>; budgetMs?: number }
export interface ProbeModule { event: string; run(level: string, context: ProbeContext): Promise<Capability[]> }
// Cross-origin access defaults to denied: callers that cannot answer for Chrome's
// site-access state must not get blanket reach beyond the observed origin.
export function probeContext(fetcher: typeof fetch, log: ProbeLog, options: ProbeOptions): ProbeContext {
  return {
    // Probes call this as a property of the context, and the browser's `fetch`
    // throws an illegal-invocation error when its receiver is not the global
    // scope, so the call is forwarded from a plain wrapper.
    fetcher: (input, init) => fetcher(input, init),
    log, servicePort: options.servicePort ?? defaults.servicePort, permitted: options.permitted ?? (async () => false), budgetMs: options.budgetMs ?? probeBudgetMs };
}
export function textDocument(response: Response): boolean {
  return response.ok && !response.redirected && /^text\/(?!html(?:\s*;|$))[a-z0-9.+-]+(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
}
// Archives are binary, so a content type is only a hint: the bytes' magic number
// and digest decide what they are. What is refused is a document that is plainly
// something else, such as a sign-in page or a JSON error, served in place of one.
export function archiveDocument(response: Response): boolean {
  return response.ok && !response.redirected && !/^(?:text\/html|application\/xhtml\+xml|application\/(?:[a-z0-9.-]+\+)?json)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
}
// The discovery index is JSON, so llms.txt's text acceptance is deliberately not
// reused: an HTML sign-in page or a plain-text soft 404 is never an index.
export function jsonDocument(response: Response): boolean {
  return response.ok && !response.redirected && /^application\/(?:[a-z0-9.-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
}
// Raw bytes under a hard cap: a declared oversize is rejected without reading,
// and a body that outgrows the cap mid-stream is cancelled. Returns the exact
// bytes received, because integrity checks must hash what the server sent.
export async function boundedBytes(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!response.body) {
    const whole = new Uint8Array(await response.arrayBuffer());
    return whole.byteLength > maxBytes ? null : whole;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel().catch(() => {}); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
