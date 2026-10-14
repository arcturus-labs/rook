import { levels, observable, webId } from './core.js';
import { webMcpPage } from './webmcp-page.js';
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
      const candidates = (await Promise.all((await chrome.tabs.query({})).map(tab => this.eligible(tab, port)))).filter((owner): owner is Owner => !!owner);
      const owners = electOwners(candidates, previous);
      await this.save(owners);
      for (const old of previous) {
        if (owners.includes(old)) continue;
        if (old.token) await this.request(old.port, '/release', { environment_id: old.id, document_token: old.token }).catch(() => {});
        await chrome.scripting.executeScript({ target: { tabId: old.tabId, documentIds: [old.documentId] }, func: webMcpPage, args: [old.id, old.port, true] }).catch(() => {});
      }
      for (const owner of owners) {
        await chrome.scripting.executeScript({ target: { tabId: owner.tabId, documentIds: [owner.documentId] }, func: webMcpPage, args: [owner.id, owner.port] }).catch(() => {});
      }
    });
  }
  private request(port: number, path: string, body: object, method = 'POST') {
    return fetch(`http://127.0.0.1:${port}/rook/webmcp${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(5_000) });
  }
  message(message: Record<string, unknown>, sender: chrome.runtime.MessageSender): Promise<unknown> {
    return this.serial(async () => {
      if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab || !sender.documentId) return;
      const owners = await this.saved();
      const owner = owners.find(owner => owner.tabId === sender.tab!.id && owner.documentId === sender.documentId && owner.id === message.environmentId);
      if (!owner) return;
      const tab = await chrome.tabs.get(owner.tabId).catch(() => undefined);
      const current = tab && await this.eligible(tab, await this.getPort());
      if (!current || current.id !== owner.id || current.documentId !== owner.documentId || current.port !== owner.port) return;
      if (message.type === 'webmcp-register') {
        const response = await this.request(owner.port, '/register', { environment_id: owner.id });
        if (!response.ok) return;
        owner.token = (await response.json()).document_token; owner.revision = 0;
        await this.save(owners);
        return { token: owner.token };
      }
      if (message.type === 'webmcp-snapshot' && message.token === owner.token && typeof message.revision === 'number' && message.revision > (owner.revision ?? 0)) {
        owner.revision = message.revision;
        await this.save(owners);
        const response = await this.request(owner.port, '/tools', { environment_id: owner.id, document_token: owner.token, tools: message.tools }, 'PUT');
        return { ok: response.ok };
      }
    });
  }
}
