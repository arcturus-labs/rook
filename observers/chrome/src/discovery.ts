import { type Capability, type Settings, probeUrl } from './core.js';

export const probeTimeoutMs = 5000;
export const probes = [{ path: 'llms.txt', convert: (text: string): Capability => ({ type: 'llms_txt', text }) }];
export function textDocument(response: Response): boolean {
  return response.ok && !response.redirected && /^text\/(?!html(?:\s*;|$))[a-z0-9.+-]+(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
}
// Probe one hierarchy level independently: no cache, no sharing between levels.
export async function probeLevel(level: string, _settings: Settings, fetcher: typeof fetch = fetch, log: (event: string, outcome: string) => void = () => {}) {
  const found: Capability[] = [];
  await Promise.all(probes.map(async definition => {
    const url = probeUrl(level, definition.path);
    log('probe', 'attempt');
    try {
      const response = await fetcher(url, { credentials: 'include', redirect: 'manual', signal: AbortSignal.timeout(probeTimeoutMs) });
      const capability = textDocument(response) ? definition.convert(await response.text()) : null;
      log('probe', capability ? 'hit' : 'miss');
      if (capability) found.push(capability);
    } catch { log('probe', 'error'); }
  }));
  return found;
}
// Probe every level concurrently; one level never blocks another.
export async function probe(levels: string[], settings: Settings, fetcher: typeof fetch = fetch, log: (event: string, outcome: string) => void = () => {}) {
  const found = new Map<string, Capability[]>();
  await Promise.all(levels.map(async level => {
    const capabilities = await probeLevel(level, settings, fetcher, log);
    if (capabilities.length) found.set(level, capabilities);
  }));
  return found;
}
