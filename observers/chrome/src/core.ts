export interface Settings { reactivatePeriod: number; servicePort: number }
// Chrome alarms cannot fire more often than once every 30 seconds.
export const alarmMinimumSeconds = 30;
export const defaults: Settings = { reactivatePeriod: 60, servicePort: 7665 };
const boundedPort = (value: unknown, fallback: number) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535 ? value : fallback;
const boundedPeriod = (value: unknown, fallback: number) => typeof value === 'number' && Number.isInteger(value) && value > 0 ? Math.max(alarmMinimumSeconds, value) : fallback;
export function settingsFrom(input: Record<string, unknown>): Settings {
  return { reactivatePeriod: boundedPeriod(input.observerReactivatePeriodSeconds, 60), servicePort: boundedPort(input.servicePort, 7665) };
}
// Storage keys naming each setting; the worker's settings-change listener and
// the options page must use these, never the internal Settings field names.
export const storageKeys = ['observerReactivatePeriodSeconds', 'servicePort'] as const;
export function isSettingsChange(changes: Record<string, unknown>): boolean {
  return Object.keys(changes).some(key => (storageKeys as readonly string[]).includes(key));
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
// Only the service's own loopback origin is excluded, so unrelated local
// servers remain observable. localhost and [::1] are NOT excluded: only an
// exact match on the configured service port's 127.0.0.1 origin is skipped.
export function observable(raw: string | undefined, incognito: boolean, port: number): boolean {
  if (!raw || incognito || !levels(raw)) return false;
  const url = new URL(raw);
  if (url.hostname === '127.0.0.1' && url.protocol === 'http:' && url.port === String(port)) return false;
  return true;
}
export function webId(level: string): string { return 'web:' + level.replace(/^https?:\/\//, ''); }
export interface Capability { type: 'llms_txt'; text: string }
export function probeUrl(level: string, path: string) { return level + '/' + path; }
export function desired(hierarchy: string[], hits: Map<string, Capability[]>): string[] { return hierarchy.filter((level, index) => index === hierarchy.length - 1 || (hits.get(level)?.length ?? 0) > 0); }
// The observer keeps no presence, history, or reference counts: every observation
// is computed from the currently focused tab and reported independently.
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
