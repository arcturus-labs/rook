import { type Capability, type Settings, probeUrl } from './core.js';

export const probeTimeoutMs = 5000;
export const probes = [{ path: 'llms.txt', convert: (text: string): Capability => ({ type: 'llms_txt', text }) }];
export interface CacheEntry { expires: number; capability: Capability | null }
// Leave headroom in Chrome's session storage quota for active memberships.
export function boundCache(cache: Record<string, CacheEntry>, maxBytes = 4 * 1024 * 1024) {
  const entries = Object.entries(cache).filter(([, item]) => item.expires > Date.now()).sort((a, b) => b[1].expires - a[1].expires);
  const kept: Record<string, CacheEntry> = {};
  let bytes = 0;
  for (const [url, entry] of entries) {
    const size = new TextEncoder().encode(JSON.stringify([url, entry])).byteLength;
    if (bytes + size > maxBytes) continue;
    kept[url] = entry;
    bytes += size;
  }
  return kept;
}
export function textDocument(response: Response): boolean {
  return response.ok && !response.redirected && /^text\/(?!html(?:\s*;|$))[a-z0-9.+-]+(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
}
export async function probe(levels: string[], settings: Settings, cache: Record<string, CacheEntry>, fetcher: typeof fetch = fetch, log: (event: string, outcome: string) => void = () => {}) {
  const updated = { ...cache };
  const found = new Map<string, Capability[]>();
  await Promise.all(levels.flatMap(level => probes.map(async definition => {
    const url = probeUrl(level, definition.path);
    let capability: Capability | null;
    if (updated[url]?.expires > Date.now()) capability = updated[url].capability;
    else {
      log('probe', 'attempt');
      try {
        const response = await fetcher(url, { credentials: settings.credentials ? 'include' : 'omit', redirect: 'manual', signal: AbortSignal.timeout(probeTimeoutMs) });
        capability = textDocument(response) ? definition.convert(await response.text()) : null;
        updated[url] = { capability, expires: Date.now() + settings.capabilityCacheTtl * 1000 };
        log('probe', capability ? 'hit' : 'miss');
      } catch { log('probe', 'error'); return; }
    }
    if (capability) found.set(level, [...(found.get(level) ?? []), capability]);
  })));
  return { found, cache: updated };
}
