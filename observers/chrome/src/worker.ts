import { WebMcpOwners } from './webmcp-owner.js';
import { relayWebMcpStream, type StreamOwner } from './webmcp-stream.js';
import { acceptablePageLoad, activationBody, fitActivation, isSettingsChange, levels, observable, settingsFrom, webId, type Capability, type Metadata, type Settings } from './core.js';
import { probeLevel } from './discovery.js';
import { injectActivated } from './injector.js';
// Exported for deterministic unit tests of the probe-and-report contract.
export { probe_and_report, observe };

interface Observation { id: string; capabilities: Capability[]; metadata: Metadata; tab: chrome.tabs.Tab }
interface PageLoad { url: string; statusCode: number }
const loads = new Map<number, PageLoad>();
const log = (operation: string, outcome: string, requestId?: string) => console.info(JSON.stringify({ component: 'rook.chrome', operation, outcome, ...(requestId ? { requestId } : {}) }));
async function settings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(null);
  return settingsFrom(stored);
}
async function focused(): Promise<chrome.tabs.Tab | undefined> {
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  const window = windows.find(item => item.focused && !item.incognito);
  if (!window?.id) return undefined;
  return (await chrome.tabs.query({ active: true, windowId: window.id }))[0];
}
function metadata(tab: chrome.tabs.Tab, url: string): Metadata {
  return { url, title: tab.title ?? '', ...(tab.favIconUrl ? { favicon_url: tab.favIconUrl } : {}) };
}
// Chrome's site-access control is authoritative for every fetch, including
// artifact URLs a published index points at on another origin.
const permitted = async (origin: string) => chrome.permissions.contains({ origins: [origin + '/*'] }).catch(() => false);
async function sendActivation(observation: Observation, port: number) {
  try {
    const capabilities = fitActivation(observation.id, observation.capabilities, observation.metadata);
    if (capabilities.length !== observation.capabilities.length) log('activate', 'capabilities_trimmed');
    const response = await fetch(`http://127.0.0.1:${port}/rook/environments/activate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: activationBody(observation.id, capabilities, observation.metadata) });
    log('activate', response.ok ? 'success' : `http_${response.status}`, response.headers.get('x-request-id') ?? undefined);
    await chrome.storage.local.set({ serviceUnreachable: !response.ok });
    // The response lists the packages to run in this page. Injection is separate
    // work that can take about a minute of retries, so nothing waits for it. The
    // relay is only asked to look again once tools may have appeared.
    if (response.ok) void injectActivated(observation.tab, await response.json().catch(() => undefined))
      .then(async installed => { if (installed) await webMcpOwners.reconcile(); }).catch(() => log('injectable', 'reconcile_failed'));
  } catch { log('activate', 'unreachable'); await chrome.storage.local.set({ serviceUnreachable: true }); }
}
// Probe one level and report it once its own probe finishes. The leaf reports
// even without artifacts; ancestors report only with discovered content.
// Started probes finish independently after focus changes: no cancellation or
// generation guards. Best effort: failures are dropped, never queued.
// probeFn/sendFn are injectable for deterministic tests; production passes the
// module defaults.
async function probe_and_report(level: string, report_even_if_no_artifacts_present: boolean, tab: chrome.tabs.Tab, port: number,
  probeFn: typeof probeLevel = probeLevel, sendFn: typeof sendActivation = sendActivation) {
  // A failing probe is an empty result, never a dropped observation: the leaf
  // decision below still runs. Matches production probeLevel, which catches.
  const capabilities = await probeFn(level, fetch, (operation: string, outcome: string) => log(operation, outcome), { servicePort: port, permitted }).catch(() => []);
  if (!capabilities.length && !report_even_if_no_artifacts_present) return;
  await sendFn({ id: webId(level), capabilities, metadata: metadata(tab, level), tab }, port);
}
async function observe(url: string, tab: chrome.tabs.Tab, config: Settings,
  probeFn: typeof probeLevel = probeLevel, sendFn: typeof sendActivation = sendActivation) {
  const hierarchy = levels(url);
  if (!hierarchy) return;
  // Each level runs concurrently and reports independently; one slow or failing
  // ancestor never blocks the leaf or another level.
  await Promise.all(hierarchy.map((level, index) => probe_and_report(level, index === hierarchy.length - 1, tab, config.servicePort, probeFn, sendFn)));
}
const webMcpOwners = new WebMcpOwners(async () => (await settings()).servicePort, tab => {
  const load = tab.id === undefined ? undefined : loads.get(tab.id);
  return !!load && load.url === tab.url && !((load.statusCode >= 200 && load.statusCode < 300) || load.statusCode === 304);
});
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'rook-webmcp-events') return;
  relayWebMcpStream(port, async message => port.sender
    ? await webMcpOwners.message({ ...message, type: 'webmcp-events' }, port.sender) as StreamOwner | undefined
    : undefined);
});
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'webmcp-register' && message?.type !== 'webmcp-snapshot' && message?.type !== 'webmcp-result') return;
  console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.message', outcome: 'received', type: message.type,
    tabId: sender.tab?.id, frameId: sender.frameId, hasDocumentId: !!sender.documentId }));
  void webMcpOwners.message(message, sender).then(reply, () => {
    console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.message', outcome: 'handler_failed', type: message.type }));
    reply(undefined);
  });
  return true;
});
async function observeCurrentFocus() {
  void webMcpOwners.reconcile().catch(() => log('webmcp.owner', 'unavailable'));
  const config = await settings();
  const tab = await focused();
  const url = tab?.url;
  // Chrome's site-access control is authoritative; a denied host is not probed.
  const granted = url && levels(url) ? await permitted(new URL(url).origin) : false;
  const load = tab?.id === undefined ? undefined : loads.get(tab.id);
  // A known failed main-frame load never activates; without a response record
  // (cached or in-page navigation) a completed tab still activates. Probe
  // results, not the navigation event, decide ancestor reporting.
  if (!tab || !observable(url, tab?.incognito ?? false, config.servicePort) || !granted ||
    (load && load.url === url && load.statusCode !== 200 && load.statusCode !== 304) ||
    !acceptablePageLoad(url, tab?.status, undefined)) {
    return;
  }
  log('lifecycle', 'observed');
  // Do not await: the next focus change starts its own independent observation.
  void observe(url!, tab, config);
}
export const reactivateAlarm = 'rook-reactivate';
// Period computation shared by production scheduling and tests, so the tested
// math is the shipped math.
export function reactivatePeriodMs(reactivatePeriod: number) { return reactivatePeriod * 1000; }
export async function scheduleAlarm(config: Settings) {
  await chrome.alarms.clear(reactivateAlarm);
  await chrome.alarms.create(reactivateAlarm, { periodInMinutes: reactivatePeriodMs(config.reactivatePeriod) / 60_000 });
}
chrome.permissions.onRemoved.addListener(() => { void webMcpOwners.reconcile().catch(() => {}); });
chrome.permissions.onAdded.addListener(() => { void observeCurrentFocus(); });
chrome.tabs.onActivated.addListener(() => { void observeCurrentFocus(); });
// Toolbar click opens the native side panel beside the active page in the
// same window. Panel behavior owns no observation state: focus changes,
// navigation, and panel open/close keep reporting through observeCurrentFocus
// exactly as before.
async function openPanel(windowId?: number) {
  try {
    if (windowId !== undefined) await chrome.sidePanel.open({ windowId });
  } catch { log('panel', 'open_failed'); }
}
void chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true })?.catch?.(() => { log('panel', 'behavior_failed'); });
chrome.action?.onClicked?.addListener(tab => { void openPanel(tab.windowId); });
chrome.webNavigation.onHistoryStateUpdated.addListener(details => { if (details.frameId === 0) void observeCurrentFocus(); });
chrome.webRequest.onBeforeRequest.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return undefined; loads.set(details.tabId, { url: details.url, statusCode: 0 }); void webMcpOwners.reconcile().catch(() => {}); return undefined; },
  { urls: ['<all_urls>'], types: ['main_frame'] });
chrome.webRequest.onCompleted.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return; loads.set(details.tabId, { url: details.url, statusCode: details.statusCode }); void observeCurrentFocus(); },
  { urls: ['<all_urls>'], types: ['main_frame'] }, ['responseHeaders']);
chrome.webRequest.onErrorOccurred.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return; loads.set(details.tabId, { url: details.url, statusCode: -1 }); void observeCurrentFocus(); },
  { urls: ['<all_urls>'], types: ['main_frame'] });
// tabs.onUpdated with a URL change or 'complete' status is the reliable
// re-check point: at 'loading' the tab still reports its previous URL/status.
// webRequest completion covers loads that never surface a tab update.
// A listener throwing here would silently disable observation, so event
// dispatch stays trivial and all fallible work happens inside observeCurrentFocus.
chrome.tabs.onUpdated.addListener((_id, info) => { if (info.status || info.url) void observeCurrentFocus(); });
chrome.tabs.onRemoved.addListener(tabId => { loads.delete(tabId); void observeCurrentFocus(); });
chrome.windows.onFocusChanged.addListener(() => { void observeCurrentFocus(); });
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && isSettingsChange(changes)) void (async () => { await scheduleAlarm(await settings()); await observeCurrentFocus(); })(); });
// Wake-capable periodic re-observation: re-query actual focus on every wake, so
// worker suspension never replays previously viewed environments.
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === reactivateAlarm) void observeCurrentFocus(); });
chrome.runtime.onStartup.addListener(() => { void (async () => { await scheduleAlarm(await settings()); await observeCurrentFocus(); })(); });
chrome.runtime.onInstalled.addListener(() => { void (async () => { await scheduleAlarm(await settings()); await observeCurrentFocus(); })(); });
log('lifecycle', 'started');
void (async () => { await scheduleAlarm(await settings()); await observeCurrentFocus(); })();
