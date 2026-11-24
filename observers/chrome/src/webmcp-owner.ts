import { levels, observable, webId } from './core.js';
import { webMcpPage, discoverWebMcpTools, installWebMcpBridge, stopWebMcpPage } from './webmcp-page.js';
// chrome.scripting.executeScript can reject for reasons worth seeing (target
// frame navigated away mid-reconcile, extension context invalidated, host
// permission revoked between election and injection); log instead of a bare
// catch so a persistently empty webmcp bundle is diagnosable from the
// background console rather than indistinguishable from "never elected".
const log = (outcome: string, detail?: Record<string, unknown>) => console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.inject', outcome, ...detail }));
const injectionStates = new Map<string, string>();
const transportLog = (outcome: string, detail?: Record<string, unknown>) => console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.message', outcome, ...detail }));
function reportInjection(tabId: number, expectedDocumentId: string, results: chrome.scripting.InjectionResult[]) {
  const matched = results.find(result => result.frameId === 0 && result.documentId === expectedDocumentId);
  const marker = matched?.result as { rook?: string; hasNativeContext?: boolean; identityMatches?: boolean; topFrame?: boolean } | undefined;
  const outcome = !matched ? results.length ? 'wrong_target' : 'no_result' : marker?.rook ?? 'executed_without_marker';
  const key = `${tabId}:${expectedDocumentId}`;
  const signature = JSON.stringify({ outcome, hasNativeContext: marker?.hasNativeContext, identityMatches: marker?.identityMatches, topFrame: marker?.topFrame });
  if (injectionStates.get(key) === signature) return;
  injectionStates.set(key, signature);
  log(outcome, { tabId, frameId: matched?.frameId, documentId: matched?.documentId, resultCount: results.length,
    hasNativeContext: marker?.hasNativeContext, identityMatches: marker?.identityMatches, topFrame: marker?.topFrame });
}
export interface Owner { id: string; tabId: number; documentId: string; port: number; token?: string; revision?: number }
export function pageIdentity(url: string): string | undefined { const hierarchy = levels(url); return hierarchy ? webId(hierarchy.at(-1)!) : undefined; }
export function electOwners(candidates: Owner[], previous: Owner[]): Owner[] {
  const chosen = new Map<string, Owner>();
  for (const owner of previous) {
    if (candidates.some(candidate => candidate.id === owner.id && candidate.tabId === owner.tabId && candidate.documentId === owner.documentId && candidate.port === owner.port)) chosen.set(owner.id, owner);
  }
  for (const candidate of candidates) if (!chosen.has(candidate.id)) chosen.set(candidate.id, candidate);
  return [...chosen.values()];
}
// Session storage survives MV3 worker suspension but not browser restart. Real
// Chrome document IDs, not tab IDs, keep late callbacks out of a new document.
export class WebMcpOwners {
  private queue: Promise<unknown> = Promise.resolve();
  private injecting = new Set<string>();
  constructor(private getPort: () => Promise<number>, private failed: (tab: chrome.tabs.Tab) => boolean) {}
  private serial<T>(work: () => Promise<T>): Promise<T> { const next = this.queue.then(work, work); this.queue = next.catch(() => {}); return next; }
  private async saved(): Promise<Owner[]> { return (await chrome.storage.session.get('webMcpOwners')).webMcpOwners as Owner[] ?? []; }
  private async save(owners: Owner[]) { await chrome.storage.session.set({ webMcpOwners: owners }); }
  private async eligible(tab: chrome.tabs.Tab, port: number): Promise<Owner | undefined> {
    if (tab.id === undefined || tab.status !== 'complete' || !observable(tab.url, tab.incognito, port) || this.failed(tab)) return;
    if (!await chrome.permissions.contains({ origins: [new URL(tab.url!).origin + '/*'] })) return;
    const frame = await chrome.webNavigation.getFrame({ tabId: tab.id, frameId: 0 }).catch(() => null);
    if (!frame?.documentId || frame.errorOccurred || pageIdentity(frame.url) !== pageIdentity(tab.url!)) return;
    return { id: pageIdentity(tab.url!)!, tabId: tab.id, documentId: frame.documentId, port };
  }
  reconcile(): Promise<void> {
    return this.serial(async () => {
      const port = await this.getPort(), previous = await this.saved();
      const tabs = await chrome.tabs.query({});
      const liveTabs = new Set(tabs.map(tab => tab.id));
      for (const key of this.injecting) if (!liveTabs.has(Number(key.split(':')[0]))) this.injecting.delete(key);
      const candidates = (await Promise.all(tabs.map(tab => this.eligible(tab, port)))).filter((owner): owner is Owner => !!owner);
      const owners = electOwners(candidates, previous);
      const activeKeys = new Set(owners.map(owner => `${owner.tabId}:${owner.documentId}`));
      for (const key of injectionStates.keys()) if (!activeKeys.has(key)) injectionStates.delete(key);
      await this.save(owners);
      for (const old of previous) {
        if (owners.includes(old)) continue;
        if (old.token) await this.request(old.port, '/release', { environment_id: old.id, document_token: old.token }).catch(() => {});
        void chrome.scripting.executeScript({ target: { tabId: old.tabId, documentIds: [old.documentId] }, func: stopWebMcpPage })
          .catch(() => log('stop_failed', { tabId: old.tabId, documentId: old.documentId }));
      }
      // Frozen renderers can leave executeScript pending until they resume.
      // Never hold the ownership/message queue while waiting for a renderer.
      for (const owner of owners) {
        const pendingKey = `${owner.tabId}:${owner.documentId}:${owner.port}`;
        if ([...this.injecting].some(key => key.startsWith(`${owner.tabId}:`))) continue;
        this.injecting.add(pendingKey);
        const target = { tabId: owner.tabId, documentIds: [owner.documentId] };
        const deadline = Date.now() + 5_000;
        // A page-provided polyfill is relayed through a main-world bridge (its
        // methods are page JS, unreachable directly from the isolated world);
        // native support needs no bridge and this call is then a cheap no-op.
        void chrome.scripting.executeScript({ target, world: 'MAIN', func: installWebMcpBridge })
          .then(bridgeResults => {
            const hasBridge = bridgeResults.some(result => result.frameId === 0 && result.documentId === owner.documentId && result.result === true);
            return chrome.scripting.executeScript({ target, func: discoverWebMcpTools, args: [hasBridge] })
              .then(async results => {
                if (Date.now() >= deadline || !results.some(result => result.frameId === 0 && result.documentId === owner.documentId && result.result === true)) return;
                // Re-enter the queue only for ownership validation, never renderer work.
                const current = await this.serial(async () => {
                  const elected = (await this.saved()).some(saved => saved.id === owner.id && saved.tabId === owner.tabId && saved.documentId === owner.documentId && saved.port === owner.port);
                  const tab = elected && await chrome.tabs.get(owner.tabId).catch(() => undefined);
                  const eligible = tab && await this.eligible(tab, await this.getPort());
                  return eligible && eligible.id === owner.id && eligible.documentId === owner.documentId && eligible.port === owner.port;
                });
                if (!current || Date.now() >= deadline) return;
                return chrome.scripting.executeScript({ target, func: webMcpPage, args: [owner.id, owner.port, hasBridge] })
                  .then(results => reportInjection(owner.tabId, owner.documentId, results));
              });
          })
          .catch(() => log('discovery_failed', { tabId: owner.tabId, documentId: owner.documentId }))
          .finally(() => { this.injecting.delete(pendingKey); });
      }
    });
  }
  private request(port: number, path: string, body: object, method = 'POST') {
    return fetch(`http://127.0.0.1:${port}/rook/webmcp${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(5_000) });
  }
  message(message: Record<string, unknown>, sender: chrome.runtime.MessageSender): Promise<unknown> {
    return this.serial(async () => {
      if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab || !sender.documentId) {
        transportLog('rejected_sender', { frameId: sender.frameId, hasTab: !!sender.tab, hasDocumentId: !!sender.documentId }); return;
      }
      const owners = await this.saved();
      const owner = owners.find(owner => owner.tabId === sender.tab!.id && owner.documentId === sender.documentId && owner.id === message.environmentId);
      if (!owner) { transportLog('rejected_unowned_sender', { tabId: sender.tab.id, frameId: sender.frameId }); return; }
      const tab = await chrome.tabs.get(owner.tabId).catch(() => undefined);
      const current = tab && await this.eligible(tab, await this.getPort());
      if (!current || current.id !== owner.id || current.documentId !== owner.documentId || current.port !== owner.port) {
        transportLog('rejected_stale_document', { tabId: owner.tabId, eligible: !!current, identityMatches: current?.id === owner.id,
          documentMatches: current?.documentId === owner.documentId, portMatches: current?.port === owner.port }); return;
      }
      if (message.type === 'webmcp-register') {
        const response = await this.request(owner.port, '/register', { environment_id: owner.id });
        if (!response.ok) { transportLog('register_http_error', { tabId: owner.tabId, status: response.status }); return; }
        owner.token = (await response.json()).document_token; owner.revision = 0;
        await this.save(owners);
        transportLog('registered', { tabId: owner.tabId });
        return { token: owner.token };
      }
      // Only the Port handler consumes this authorization. It uses stored
      // identity/port/credential, never a page-supplied network destination.
      if (message.type === 'webmcp-events' && owner.token && message.token === owner.token) {
        return { environmentId: owner.id, port: owner.port, token: owner.token };
      }
      // Results carry no page-supplied identity: the stored credential and the
      // validated owner above decide where the submission goes. An executed
      // action is submitted at most once and never retried.
      if (message.type === 'webmcp-result') {
        const callId = typeof message.callId === 'string' ? message.callId : '';
        const result = message.result;
        if (!owner.token || message.token !== owner.token || !callId.trim() || callId.length > 128 || !result || typeof result !== 'object' || Array.isArray(result)) {
          transportLog('rejected_result', { tabId: owner.tabId, registered: !!owner.token, credentialMatches: !!owner.token && message.token === owner.token,
            callIdValid: !!callId.trim() && callId.length <= 128, resultValid: !!result && typeof result === 'object' && !Array.isArray(result) }); return;
        }
        const response = await this.request(owner.port, '/result', { call_id: callId, document_token: owner.token, result });
        transportLog(response.ok ? 'result_relayed' : 'result_http_error', { tabId: owner.tabId, status: response.status });
        return { ok: response.ok };
      }
      // Observer-computed diff, not a full-bundle replacement: added/updated
      // definitions plus removed names. The worker's own revision check here
      // guards against duplicate/out-of-order relay before the HTTP request;
      // the server independently fences the same revision for its session.
      if (message.type === 'webmcp-diff' && message.token === owner.token && typeof message.revision === 'number' && message.revision > (owner.revision ?? 0)) {
        owner.revision = message.revision;
        await this.save(owners);
        const response = await this.request(owner.port, '/tools', { environment_id: owner.id, document_token: owner.token, revision: message.revision,
          added: message.added, updated: message.updated, removed: message.removed }, 'PUT');
        transportLog(response.ok ? 'diff_saved' : 'diff_http_error', { tabId: owner.tabId, status: response.status, revision: message.revision });
        return { ok: response.ok };
      }
    });
  }
}
