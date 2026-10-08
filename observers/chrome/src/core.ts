export interface Settings {
  activationDwell: number; attentionThreshold: number;
  servicePort: number; capabilityCacheTtl: number;
}
export const defaults: Settings = { activationDwell: 0, attentionThreshold: 5, servicePort: 7665, capabilityCacheTtl: 86400 };
const bounded = (value: unknown, fallback: number, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
export function settingsFrom(input: Record<string, unknown>): Settings {
  return { activationDwell: bounded(input.activationDwell, 0, 0, 30), attentionThreshold: bounded(input.attentionThreshold, 5, 0, 30),
    servicePort: bounded(input.servicePort, 7665, 1, 65535), capabilityCacheTtl: bounded(input.capabilityCacheTtl, 86400, 0, 86400) };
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
export function observable(raw: string | undefined, incognito: boolean, port: number): boolean {
  if (!raw || incognito || !levels(raw)) return false;
  const url = new URL(raw);
  if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.protocol === 'http:' && url.port === String(port)) return false;
  return true;
}
export function webId(level: string): string { return 'web:' + level.replace(/^https?:\/\//, ''); }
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
// webRequest records failures, but cached and in-page navigations may have no main-frame event.
// A completed tab without a response record is observable; a pending or failed request is not.
export function acceptablePageLoad(tabUrl: string | undefined, tabStatus: string | undefined, load: PageLoad | undefined): boolean {
  if (tabStatus !== 'complete' || !tabUrl || !levels(tabUrl)) return false;
  if (!load) return true;
  if (load.statusCode <= 0) return false;
  if (levels(tabUrl)?.at(-1) !== levels(load.url)?.at(-1)) return true;
  return (load.statusCode >= 200 && load.statusCode < 300) || load.statusCode === 304;
}
