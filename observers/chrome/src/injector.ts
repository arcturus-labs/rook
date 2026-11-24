import { installPackage, type InjectionEvent, type PageInjection } from './injectable-page.js';
import { pageIdentity } from './webmcp-owner.js';
import { WEBMCP_POLYFILL_SOURCE } from './webmcp-polyfill-source.js';

// Runs the packages Rook returned in an activation response inside the activated
// tab's main world. Separate from the WebMCP relay: the two meet only in the
// page's `document.modelContext`, where the relay later finds the registered tools
// like any other. Package and store names are the only identifying values logged;
// never page URLs, environment ids, script text or arguments.
export interface Injection extends PageInjection { type: string }

const log = (outcome: string, detail: Record<string, unknown>) =>
  console.info(JSON.stringify({ component: 'rook.chrome', operation: 'injectable.install', outcome, ...detail }));

function injections(value: unknown): Injection[] {
  const list = (value as { injections?: unknown } | null)?.injections;
  if (!Array.isArray(list)) return [];
  return list.filter((item): item is Injection => !!item && typeof item === 'object' && item.type === 'webmcp' &&
    ['name', 'store', 'hash', 'script'].every(field => typeof item[field] === 'string' && item[field]));
}

// Failures are logged and never thrown: whatever happens, the page and its own
// tools are left alone and observation continues. Resolves true when a package
// was newly installed, so the caller can have the relay look for the new tools.
export async function injectActivated(tab: chrome.tabs.Tab, response: unknown): Promise<boolean> {
  const packages = injections(response);
  if (!packages.length || tab.id === undefined || !tab.url) return false;
  const frame = await chrome.webNavigation.getFrame({ tabId: tab.id, frameId: 0 }).catch(() => null);
  if (!frame?.documentId || frame.errorOccurred || pageIdentity(frame.url) !== pageIdentity(tab.url)) {
    for (const item of packages) log('skipped', { package: item.name, store: item.store, category: 'not_ready' });
    return false;
  }
  const target = { tabId: tab.id, documentIds: [frame.documentId] };
  const installed = await Promise.all(packages.map(async item => {
    const names = { package: item.name, store: item.store };
    try {
      const results = await chrome.scripting.executeScript({ target, world: 'MAIN', func: installPackage,
        args: [{ name: item.name, store: item.store, hash: item.hash, script: item.script }, WEBMCP_POLYFILL_SOURCE] });
      const events = results.find(result => result.documentId === frame.documentId)?.result as InjectionEvent[] | undefined;
      if (!events) { log('skipped', { ...names, category: 'not_ready' }); return false; }
      for (const event of events) log(event.outcome, { ...names, attempt: event.attempt, ...(event.category ? { category: event.category } : {}),
        ...(event.delayMs ? { delayMs: event.delayMs } : {}) });
      return events.some(event => event.outcome === 'installed');
    } catch { log('skipped', { ...names, category: 'not_ready' }); return false; }
  }));
  return installed.some(Boolean);
}
