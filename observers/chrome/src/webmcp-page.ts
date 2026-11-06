// Short-lived, network-free probe serialized into the elected isolated world.
export async function discoverWebMcpTools(): Promise<boolean> {
  const context = (document as Document & { modelContext?: { getTools(): Promise<{ window: Window }[]> } }).modelContext;
  if (window !== window.top || !context || '__isWebMCPPolyfill' in context) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const tools = await Promise.race([
      context.getTools(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Discovery timed out')), 3_000); }),
    ]);
    const found = tools.some(tool => tool.window === window);
    if (!found) (globalThis as typeof globalThis & { __rookWebMcp?: { refresh(): void } }).__rookWebMcp?.refresh();
    return found;
  } catch { return false; } finally { clearTimeout(timer); }
}

// Teardown must not inject the connection implementation into an empty page.
export function stopWebMcpPage() {
  (globalThis as typeof globalThis & { __rookWebMcp?: { stop(): void } }).__rookWebMcp?.stop();
}

// Serialized by chrome.scripting.executeScript: keep all runtime dependencies
// inside this function. Runs only in the elected top-level isolated world.
export async function webMcpPage(environmentId: string, port: number) {
  interface Tool { name: string; description: string; window: Window; title?: string; inputSchema?: unknown; annotations?: unknown; origin?: string }
  interface Context extends EventTarget { getTools(): Promise<Tool[]>; executeTool(tool: Tool, args: object): Promise<string> }
  const root = globalThis as typeof globalThis & { __rookWebMcp?: { id: string; port: number; refresh(): void; stop(): void } };
  const prior = root.__rookWebMcp;
  const context = (document as Document & { modelContext?: Context }).modelContext;
  const native = context && !('__isWebMCPPolyfill' in context) ? context : undefined;
  try {
    if (window !== window.top || !native || !(await native.getTools()).some(tool => tool.window === window)) {
      // Existing transport must publish its empty snapshot before closing.
      if (native && window === window.top) prior?.refresh(); else prior?.stop();
      return { rook: 'no_tools' };
    }
  } catch { prior?.stop(); return { rook: 'discovery_failed' }; }
  if (prior?.id === environmentId && prior.port === port) { prior.refresh(); return { rook: 'refreshed' }; }
  prior?.stop();
  let stopped = false, source: chrome.runtime.Port | undefined, token = '', lastSeen = 0, retry: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0, generation = 0, revision = 0, disconnects = 0, reconnects = 0, downSince = Date.now();
  const log = (outcome: string, downtimeMs = 0) => console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.connection', outcome, disconnects, reconnects, downtimeMs }));
  const identity = () => {
    const url = new URL(location.href);
    return 'web:' + url.host + (url.pathname.split('/').filter(Boolean).length ? '/' + url.pathname.split('/').filter(Boolean).join('/') : '');
  };
  const valid = () => !stopped && identity() === environmentId && window === window.top;
  async function snapshot() {
    const current = ++revision, connection = generation, credential = token;
    try {
      const tools = native ? (await native.getTools()).filter(tool => tool.window === window).map(tool => {
        // WebIDL attributes can live on the prototype: object spread loses them.
        const definition: Record<string, unknown> = { name: tool.name, description: tool.description };
        for (const field of ['title', 'inputSchema', 'annotations', 'origin'] as const) if (tool[field] !== undefined) definition[field] = tool[field];
        return JSON.parse(JSON.stringify(definition));
      }) : [];
      if (!valid() || !credential || current !== revision || connection !== generation) return;
      // Serialize sends as well as reads so an older HTTP request cannot win.
      const response = await chrome.runtime.sendMessage({ type: 'webmcp-snapshot', environmentId, token: credential, revision: current, tools });
      if (response?.ok && tools.length === 0 && current === revision && connection === generation) controller.stop();
    } catch { log('snapshot_failed'); }
  }
  function lost() {
    if (stopped || retry) return;
    ++generation; token = ''; source?.disconnect(); source = undefined;
    disconnects++; if (!downSince) downSince = Date.now(); log('disconnected');
    // The old Port is closed before scheduling; there is only one retry loop.
    const delay = Math.min(30_000, 500 * 2 ** Math.min(attempt++, 6)) * (0.75 + Math.random() * 0.5);
    retry = setTimeout(() => { retry = undefined; void connect(); }, delay);
  }
  async function connect() {
    if (!valid()) { controller.stop(); return; }
    const connection = ++generation;
    try {
      if (!native || !(await native.getTools()).some(tool => tool.window === window)) { controller.stop(); return; }
      if (!valid() || connection !== generation) return;
      const registration = await chrome.runtime.sendMessage({ type: 'webmcp-register', environmentId });
      if (!valid() || connection !== generation) return;
      if (!registration?.token) { lost(); return; }
      token = registration.token;
      if (!(await native.getTools()).some(tool => tool.window === window)) { await snapshot(); return; }
      if (!valid() || connection !== generation) return;
      const credential = token;
      source = chrome.runtime.connect({ name: 'rook-webmcp-events' });
      lastSeen = Date.now();
      source.onDisconnect.addListener(() => { if (connection === generation) lost(); });
      source.onMessage.addListener(event => {
        if (!valid() || connection !== generation) return;
        if (event.event === 'ready') {
          lastSeen = Date.now(); attempt = 0; reconnects++; log('connected', Date.now() - downSince); downSince = 0; void snapshot(); return;
        }
        if (event.event === 'heartbeat') { lastSeen = Date.now(); return; }
        if (event.event !== 'call') return;
        void (async () => {
          if (!valid() || connection !== generation) return;
          const call = event.data;
          // Never execute stale dispatch after a suspended document resumes.
          if (Date.now() >= call.deadline) return;
          let result: object;
          try {
            const tool = (await native?.getTools())?.find(tool => tool.window === window && tool.name === call.tool_name);
            if (!valid() || connection !== generation || Date.now() >= call.deadline) return;
            if (!tool || !native) result = { ok: false, error: { code: 'tool_unavailable', message: 'The tool is no longer registered in the owner document.' } };
            else result = { ok: true, value: await native.executeTool(tool, call.args) };
          } catch (error) {
            const name = error instanceof DOMException ? error.name : '';
            const code = name === 'NotFoundError' ? 'tool_unavailable' : name === 'DataError' ? 'invalid_input' : name === 'AbortError' ? 'navigation' : 'tool_error';
            result = { ok: false, error: { code, message: 'The browser could not complete the tool execution.' } };
          }
          if (!valid() || connection !== generation) return;
          // The trusted worker submits the result: a site-origin loopback request
          // can be blocked by the browser, and the worker revalidates ownership.
          await chrome.runtime.sendMessage({ type: 'webmcp-result', environmentId, token: credential, callId: call.call_id, result });
        })().catch(() => log('result_failed'));
      });
      source.postMessage({ type: 'open', environmentId, token: credential });
    } catch { if (connection === generation) lost(); }
  }
  const watchdog = setInterval(() => {
    if (!valid()) { controller.stop(); return; }
    if (source && Date.now() - lastSeen > 45_000) { lost(); return; }
    // Actual Port traffic (not just an open Port) resets MV3's idle timer.
    // No HTTP originates in the document; a frozen page can lose availability.
    try { source?.postMessage({ type: 'ping' }); } catch { lost(); }
  }, 5_000);
  const changed = () => { void snapshot(); };
  const unload = () => controller.stop();
  const controller = { id: environmentId, port, refresh: changed, stop() {
    stopped = true; ++generation; token = ''; source?.disconnect(); clearTimeout(retry); clearInterval(watchdog);
    native?.removeEventListener('toolchange', changed); window.removeEventListener('pagehide', unload);
    if (root.__rookWebMcp === controller) delete root.__rookWebMcp;
  } };
  root.__rookWebMcp = controller;
  native?.addEventListener('toolchange', changed); window.addEventListener('pagehide', unload);
  // Suspended/discarded documents cannot promise availability. Watchdog and
  // deadline checks recover on resume without replaying earlier actions.
  void connect();
  return { rook: 'started', hasNativeContext: !!native, identityMatches: identity() === environmentId, topFrame: window === window.top };
}
