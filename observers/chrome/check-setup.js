// Paste this entire file into Rook's service-worker DevTools Console.
// It inspects only PizzaMaker and returns counts/booleans, never credentials.
(async () => {
  const environmentId = 'web:googlechromelabs.github.io/webmcp-tools/demos/pizza-maker';
  const demoOrigin = 'https://googlechromelabs.github.io';
  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting || !chrome.storage?.session) {
    console.log(JSON.stringify({ ok: false, stage: 'console_context', nextAction: 'Run in the Rook Chrome Observer service-worker Console, not the page Console.' }));
    return;
  }
  const bounded = async promise => {
    let timer;
    try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 5000); })]); }
    finally { clearTimeout(timer); }
  };
  const checks = { ok: false, stage: 'chrome', extensionName: chrome.runtime.getManifest().name };
  try {
    const settings = await chrome.storage.local.get('servicePort');
    checks.port = Number.isInteger(settings.servicePort) && settings.servicePort >= 1 && settings.servicePort <= 65535 ? settings.servicePort : 7665;
    checks.hostAccess = await chrome.permissions.contains({ origins: [demoOrigin + '/*'] });
    const tabs = await chrome.tabs.query({});
    checks.frozenTabCount = tabs.filter(t => t.frozen).length;
    const owners = (await chrome.storage.session.get('webMcpOwners')).webMcpOwners ?? [];
    const owner = owners.find(o => o.id === environmentId);
    checks.hasPizzaOwner = !!owner;
    if (owner) {
      const tab = tabs.find(t => t.id === owner.tabId);
      checks.ownerFrozen = !!tab?.frozen;
      checks.ownerDiscarded = !!tab?.discarded;
      checks.ownerPortMatches = owner.port === checks.port;
      checks.hasRegistration = !!owner.token;
      checks.snapshotRevision = owner.revision ?? 0;
      if (checks.hostAccess && !checks.ownerFrozen && !checks.ownerDiscarded) {
        checks.stage = 'page_probe';
        const results = await bounded(chrome.scripting.executeScript({
          target: { tabId: owner.tabId, documentIds: [owner.documentId] },
          func: async () => {
            const context = document.modelContext;
            const nativeContext = !!context && !('__isWebMCPPolyfill' in context);
            const tools = nativeContext ? await context.getTools() : [];
            const permissions = {};
            for (const name of ['local-network-access', 'loopback-network']) {
              try { permissions[name] = (await navigator.permissions.query({ name })).state; }
              catch { permissions[name] = 'not_exposed'; }
            }
            return { nativeContext, topFrame: window === window.top, topLevelToolCount: tools.filter(t => t.window === window).length,
              hasRookController: !!globalThis.__rookWebMcp, permissions };
          },
        }));
        checks.page = results.find(r => r.frameId === 0 && r.documentId === owner.documentId)?.result;
      }
    }
    checks.ok = Boolean(checks.extensionName === 'Rook Chrome Observer' && checks.hostAccess && checks.hasPizzaOwner &&
      checks.ownerPortMatches && checks.hasRegistration && checks.snapshotRevision > 0 &&
      checks.page?.nativeContext && checks.page?.topLevelToolCount === 7 && checks.page?.hasRookController);
    checks.stage = 'complete';
    checks.nextAction = 'Run scripts/check-chrome-webmcp.sh --live with this port to prove a live server call. Browser checks alone do not prove it.';
  } catch {
    checks.nextAction = 'Check site access, activate/refresh PizzaMaker, and rebuild/reload Rook. A timed-out probe can finish later without changing page state.';
  }
  console.log(JSON.stringify(checks));
  return checks;
})();
