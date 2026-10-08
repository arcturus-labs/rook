import { acceptablePageLoad, counts, defaults, desired, leaveFocus, levels, observable, settingsFrom, updatePresence, webId, type PageLoad, type PresenceState, type Settings, type Capability } from './core.js';
import { boundCache, probe, type CacheEntry } from './discovery.js';

interface Observation { id: string; capabilities: Capability[]; metadata: { url: string; title: string; favicon_url?: string } }
interface Stored { presence: PresenceState; reported: string[]; observations: Record<string, Observation>; cache: Record<string, CacheEntry>; loads: Record<string, PageLoad>; lastTab?: number; lastUrl?: string; focusedAt?: number }
const empty = (): Stored => ({ presence: { tabs: {} }, reported: [], observations: {}, cache: {}, loads: {} });
const log = (operation: string, outcome: string, requestId?: string) => console.info(JSON.stringify({ component: 'rook.chrome', operation, outcome, ...(requestId ? { requestId } : {}) }));
let queue = Promise.resolve();
let currentSettings = defaults;
function enqueue(task: () => Promise<void>) { queue = queue.then(task).catch(() => log('lifecycle', 'error')); }
async function load(): Promise<Stored> { return (await chrome.storage.session.get('observer')).observer as Stored ?? empty(); }
async function save(state: Stored) { await chrome.storage.session.set({ observer: state }); }
async function settings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(null);
  for (const key of ['activationDwell', 'attentionThreshold']) if (typeof stored[key] === 'number' && (stored[key] < 0 || stored[key] > 30)) log('settings', 'clamped');
  return settingsFrom(stored);
}
async function focused(): Promise<chrome.tabs.Tab | undefined> {
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  const window = windows.find(item => item.focused && !item.incognito);
  if (!window?.id) return undefined;
  return (await chrome.tabs.query({ active: true, windowId: window.id }))[0];
}
function metadata(tab: chrome.tabs.Tab, url: string): Observation['metadata'] {
  return { url, title: tab.title ?? '', ...(tab.favIconUrl ? { favicon_url: tab.favIconUrl } : {}) };
}
async function send(action: 'activate' | 'deactivate', observation: Observation, port: number) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/rook/environments/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action === 'activate' ? { environment_id: observation.id, ...(observation.capabilities.length ? { capabilities: observation.capabilities } : {}), metadata: observation.metadata } : { environment_id: observation.id }) });
    log(action, response.ok ? 'success' : `http_${response.status}`, response.headers.get('x-request-id') ?? undefined);
    await chrome.storage.local.set({ serviceUnreachable: !response.ok });
    return response.ok;
  } catch { log(action, 'unreachable'); await chrome.storage.local.set({ serviceUnreachable: true }); return false; }
}
async function reconcile(state: Stored, settings: Settings, observationEvent = false) {
  const wanted = counts(state.presence);
  for (const id of state.reported.filter(id => !wanted.has(id))) {
    await send('deactivate', state.observations[id], settings.servicePort);
    state.reported = state.reported.filter(value => value !== id);
    delete state.observations[id];
  }
  for (const id of wanted.keys()) if ((observationEvent || !state.reported.includes(id)) && state.observations[id]) {
    if (await send('activate', state.observations[id], settings.servicePort)) {
      if (!state.reported.includes(id)) state.reported.push(id);
    } else state.reported = state.reported.filter(value => value !== id);
  }
  await save(state);
}
async function settingsFromStorage() { currentSettings = await settings(); return currentSettings; }
async function refresh() {
  const config = await settingsFromStorage();
  const state = await load();
  const tab = await focused();
  const url = tab?.url;
  // Chrome's site-access control is authoritative; a denied host is not probed.
  const permitted = url && levels(url) ? await chrome.permissions.contains({ origins: [new URL(url).origin + '/*'] }).catch(() => false) : false;
  const eligible = observable(url, tab?.incognito ?? false, config.servicePort) && permitted &&
    acceptablePageLoad(url, tab?.status, tab?.id === undefined ? undefined : state.loads[tab.id]);
  const hierarchy = eligible ? levels(url!)! : null;
  const normalized = hierarchy?.at(-1);
  const changed = state.lastTab !== tab?.id || state.lastUrl !== normalized;
  if (changed) {
    if (state.lastTab !== undefined) state.presence = leaveFocus(state.presence, state.lastTab,
      Date.now() - (state.focusedAt ?? Date.now()), config.attentionThreshold * 1000);
    state.lastTab = tab?.id;
    state.lastUrl = normalized;
    state.focusedAt = normalized ? Date.now() : undefined;
  }
  if (tab?.id !== undefined && hierarchy && normalized) {
    if (config.activationDwell) await new Promise(resolve => setTimeout(resolve, config.activationDwell * 1000));
    const active = await focused();
    if (active?.id === tab.id && acceptablePageLoad(active.url, active.status, state.loads[tab.id]) && levels(active.url ?? '')?.at(-1) === normalized) {
      const result = await probe(hierarchy, config, state.cache, fetch, (operation, outcome) => log(operation, outcome));
      state.cache = boundCache(result.cache);
      const ids = desired(hierarchy, result.found).map(webId);
      state.presence = updatePresence(state.presence, tab.id, ids);
      for (const level of hierarchy) {
        const id = webId(level);
        if (ids.includes(id)) state.observations[id] = { id, capabilities: result.found.get(level) ?? [], metadata: metadata(tab, level) };
      }
    }
  }
  log('lifecycle', changed ? 'changed' : 'reconciled');
  await reconcile(state, config, true);
}
chrome.tabs.onActivated.addListener(() => enqueue(refresh));
chrome.webNavigation.onHistoryStateUpdated.addListener(details => { if (details.frameId === 0) enqueue(refresh); });
chrome.webRequest.onBeforeRequest.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return undefined; enqueue(async () => {
  const state = await load(); state.loads[details.tabId] = { url: details.url, statusCode: 0, contentType: '' }; await save(state); await refresh();
}); return undefined; }, { urls: ['<all_urls>'], types: ['main_frame'] });
chrome.webRequest.onCompleted.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return; enqueue(async () => {
  const state = await load();
  state.loads[details.tabId] = { url: details.url, statusCode: details.statusCode,
    contentType: details.responseHeaders?.find(header => header.name.toLowerCase() === 'content-type')?.value ?? '' };
  await save(state); await refresh();
}); }, { urls: ['<all_urls>'], types: ['main_frame'] }, ['responseHeaders']);
chrome.webRequest.onErrorOccurred.addListener(details => { if (details.tabId < 0 || details.frameId !== 0) return; enqueue(async () => {
  const state = await load(); state.loads[details.tabId] = { url: details.url, statusCode: -1, contentType: '' }; await save(state); await refresh();
}); }, { urls: ['<all_urls>'], types: ['main_frame'] });
chrome.tabs.onUpdated.addListener((_id, info) => { if (info.status === 'complete' || info.status === 'loading' || info.url) enqueue(refresh); });
chrome.tabs.onRemoved.addListener(tabId => enqueue(async () => { const state = await load(); delete state.loads[tabId]; await save(state); await refresh(); }));
chrome.windows.onFocusChanged.addListener(() => enqueue(refresh));
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && Object.keys(changes).some(key => key in defaults)) enqueue(async () => {
  if (changes.servicePort) await reconcileServicePresence();
  await refresh();
}); });
// Reconcile web presence against session memberships on startup and port changes.
// This intentionally also deactivates web presence without this observer's membership.
async function reconcileServicePresence() {
  const config = await settingsFromStorage();
  const state = await load();
  try {
    const response = await fetch(`http://127.0.0.1:${config.servicePort}/rook/environments?active=true&inactive=false`);
    if (!response.ok) { log('startup_reconcile', `http_${response.status}`, response.headers.get('x-request-id') ?? undefined); return; }
    const active = await response.json() as Record<string, unknown>;
    const wanted = counts(state.presence);
    for (const id of Object.keys(active)) {
      if (!id.startsWith('web:') || wanted.has(id)) continue;
      await send('deactivate', { id, capabilities: [], metadata: { url: '', title: '' } }, config.servicePort);
      state.reported = state.reported.filter(value => value !== id);
      delete state.observations[id];
    }
    await save(state);
    log('startup_reconcile', 'success', response.headers.get('x-request-id') ?? undefined);
  } catch { log('startup_reconcile', 'unreachable'); }
}
log('lifecycle', 'started');
enqueue(async () => { await reconcileServicePresence(); await refresh(); });
