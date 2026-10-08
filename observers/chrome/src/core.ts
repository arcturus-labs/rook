export interface Settings {
  activationDwell: number; attentionThreshold: number; credentials: boolean;
  servicePort: number; capabilityCacheTtl: number; denylist: string[];
}
export const defaults: Settings = { activationDwell: 0, attentionThreshold: 10, credentials: true, servicePort: 7665, capabilityCacheTtl: 86400, denylist: [] };
const bounded = (value: unknown, fallback: number, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
export function settingsFrom(input: Record<string, unknown>): Settings {
  return { activationDwell: bounded(input.activationDwell, 0, 0, 30), attentionThreshold: bounded(input.attentionThreshold, 10, 0, 30), credentials: typeof input.credentials === 'boolean' ? input.credentials : true,
    servicePort: bounded(input.servicePort, 7665, 1, 65535), capabilityCacheTtl: bounded(input.capabilityCacheTtl, 86400, 0, 86400), denylist: Array.isArray(input.denylist) ? input.denylist.filter((x): x is string => typeof x === 'string') : [] };
}
export function levels(raw: string): string[] | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const parts = url.pathname.split('/').filter(Boolean);
    const result = [url.origin];
    for (let i = 1; i <= parts.length; i++) result.push(url.origin + '/' + parts.slice(0, i).join('/'));
    return result;
  } catch { return null; }
}
export function observable(raw: string | undefined, incognito: boolean, port: number, denylist: string[]): boolean {
  if (!raw || incognito || !levels(raw)) return false;
  const url = new URL(raw);
  if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.protocol === 'http:' && url.port === String(port)) return false;
  return !denylist.some(entry => {
    const value = entry.trim().toLowerCase();
    if (!value) return false;
    // Entries are either exact hosts (including their subdomains) or normalized URL prefixes.
    if (value.includes('://')) { const prefix = levels(value)?.at(-1); const current = levels(raw)!.at(-1)!; return !!prefix && (current === prefix || current.startsWith(prefix + '/')); }
    return url.hostname === value || url.hostname.endsWith('.' + value);
  });
}
export interface Capability { type: 'llms_txt'; text: string }
export function probeUrl(level: string, path: string) { return level + '/' + path; }
export function desired(hierarchy: string[], hits: Map<string, Capability[]>): string[] { return hierarchy.filter((level, index) => index === hierarchy.length - 1 || (hits.get(level)?.length ?? 0) > 0); }
export interface TabPresence { ids: string[] }
export interface PresenceState { tabs: Record<string, TabPresence> }
export function updatePresence(state: PresenceState, tab: number, ids: string[]): PresenceState {
  const tabs = { ...state.tabs };
  if (ids.length) tabs[tab] = { ids };
  else delete tabs[tab];
  return { tabs };
}
export function leaveFocus(state: PresenceState, tab: number, focusedMs: number, thresholdMs: number): PresenceState {
  const tabs = { ...state.tabs };
  if (tabs[tab] && focusedMs >= thresholdMs) tabs[`viewed:${tab}:${Date.now()}`] = tabs[tab];
  delete tabs[tab];
  return { tabs };
}
export function counts(state: PresenceState) { const result = new Map<string, number>(); for (const tab of Object.values(state.tabs)) for (const id of tab.ids) result.set(id, (result.get(id) ?? 0) + 1); return result; }
export interface PageLoad { url: string; statusCode: number; contentType: string }
// tabs.status only reports completion, not HTTP status or MIME; webRequest's main_frame response supplies both.
export function acceptablePageLoad(tabUrl: string | undefined, tabStatus: string | undefined, load: PageLoad | undefined): boolean {
  return tabStatus === 'complete' && !!tabUrl && !!load && levels(tabUrl)?.at(-1) === levels(load.url)?.at(-1) &&
    load.statusCode >= 200 && load.statusCode < 300 && /^text\/html(?:\s*;|$)/i.test(load.contentType);
}
