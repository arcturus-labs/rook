// Runs entirely in the page's own main-world realm: no `chrome.*`, no
// extension identity, nothing beyond talking to a page-provided polyfill and
// relaying through `postMessage` to the isolated world. Idempotent so every
// reconcile cycle can call it safely; a repeat call is a cheap no-op.
export function installWebMcpBridge(): boolean {
  interface BridgeTool { name: string; description: string; execute?(args: object): unknown; [key: string]: unknown }
  interface BridgeContext extends EventTarget { getTools(): Promise<BridgeTool[]>; executeTool(tool: BridgeTool, args: object): Promise<string> }
  const root = globalThis as typeof globalThis & { __rookWebMcpBridge?: boolean };
  const context = (document as Document & { modelContext?: BridgeContext }).modelContext;
  if (!context || typeof context.getTools !== 'function' || typeof context.executeTool !== 'function') return false;
  if (root.__rookWebMcpBridge) return true;
  root.__rookWebMcpBridge = true;
  const handles = new Map<number, BridgeTool>();
  let nextHandle = 1;
  const FIELDS = ['title', 'inputSchema', 'annotations', 'outputSchema', 'origin'] as const;
  function serialize(tool: BridgeTool) {
    const handle = nextHandle++;
    handles.set(handle, tool);
    const definition: Record<string, unknown> = { name: tool.name, description: tool.description, __rookHandle: handle };
    for (const field of FIELDS) if (tool[field] !== undefined && tool[field] !== null) definition[field] = tool[field];
    // Page-authored values only; never a function/window/handle leaks into the reply.
    return JSON.parse(JSON.stringify(definition));
  }
  function reply(requestId: number, body: { ok: true; value: unknown } | { ok: false; error: { name: string; message: string } }) {
    window.postMessage({ __rookWebMcp: true, type: 'result', requestId, ...body }, location.origin);
  }
  function errorOf(error: unknown) {
    return { name: error instanceof DOMException ? error.name : '', message: 'The page polyfill could not complete the request.' };
  }
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || !event.data || event.data.__rookWebMcp !== true || event.data.type === 'result') return;
    const { type, requestId } = event.data as { type: string; requestId: number };
    if (!Number.isSafeInteger(requestId) || requestId < 1) return;
    if (type === 'getTools') {
      handles.clear();
      context.getTools().then(tools => reply(requestId, { ok: true, value: tools.filter(tool => (tool.source ?? tool.window) === window).map(serialize) })).catch(error => reply(requestId, { ok: false, error: errorOf(error) }));
    } else if (type === 'executeTool') {
      if (!Number.isSafeInteger(event.data.handle) || !event.data.args || typeof event.data.args !== 'object' || Array.isArray(event.data.args)) return;
      const tool = handles.get(event.data.handle as number);
      if (!tool) { reply(requestId, { ok: false, error: { name: 'NotFoundError', message: 'The tool is no longer registered in the owner document.' } }); return; }
      context.executeTool(tool, event.data.args as object).then(value => reply(requestId, { ok: true, value })).catch(error => reply(requestId, { ok: false, error: errorOf(error) }));
    }
  });
  context.addEventListener('toolchange', () => window.postMessage({ __rookWebMcp: true, type: 'toolchange' }, location.origin));
  return true;
}

// Short-lived, network-free probe serialized into the elected isolated world.
export async function discoverWebMcpTools(hasBridge = false): Promise<boolean> {
  if (window !== window.top) return false;
  if ((globalThis as typeof globalThis & { __rookWebMcp?: unknown }).__rookWebMcp) return true;
  const native = (document as Document & { modelContext?: NativeApi }).modelContext;
  if (!native || '__isWebMCPPolyfill' in native) return hasBridge;
  const page = { context: { getTools: () => native.getTools().then(tools => tools.filter(tool => (tool.source ?? tool.window) === window)) } };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const tools = await Promise.race([
      page.context.getTools(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Discovery timed out')), 3_000); }),
    ]);
    const found = tools.length > 0;
    if (!found) (globalThis as typeof globalThis & { __rookWebMcp?: { refresh(): void } }).__rookWebMcp?.refresh();
    return found;
  } catch { return false; } finally { clearTimeout(timer); }
}

// Teardown must not inject the connection implementation into an empty page.
export function stopWebMcpPage() {
  (globalThis as typeof globalThis & { __rookWebMcp?: { stop(): void } }).__rookWebMcp?.stop();
}

// One retained Tool handle, uniform whether it is a native WebIDL object (its
// own exact registration, usable with the browser's executeTool directly) or a
// bridge-relayed definition carrying an opaque numeric handle into the page's
// main-world polyfill. Never re-derived by name once retained.
interface ToolHandle { name: string; description: string; [key: string]: unknown }
interface PageContext {
  getTools(): Promise<ToolHandle[]>;
  executeTool(tool: ToolHandle, args: object): Promise<string>;
  onChange(fn: () => void): void;
  offChange(fn: () => void): void;
}
interface NativeTool extends ToolHandle { source?: Window; window?: Window }
interface NativeApi extends EventTarget { getTools(): Promise<NativeTool[]>; executeTool(tool: NativeTool, args: object): Promise<string> }

// Serialized by chrome.scripting.executeScript: keep all runtime dependencies
// inside this function. Runs only in the elected top-level isolated world.
export async function webMcpPage(environmentId: string, port: number, hasBridge = false) {
function nativeContext(native: NativeApi): PageContext {
  // tool.window is the pre-PR#348 name; accept it as a transition fallback
  // until every supported browser ships `source`.
  const owns = (tool: NativeTool) => (tool.source ?? tool.window) === window;
  return {
    getTools: () => { let timer: ReturnType<typeof setTimeout> | undefined; return Promise.race([native.getTools(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Discovery timed out')), 3_000); })]).then(tools => tools.filter(owns)).finally(() => clearTimeout(timer)); },
    executeTool: (tool, args) => native.executeTool(tool as NativeTool, args),
    onChange: fn => native.addEventListener('toolchange', fn),
    offChange: fn => native.removeEventListener('toolchange', fn),
  };
}
// Talks only to the bridge this same document's isolated world asked the
// background to install into the main world; never a network request.
function bridgeContext(): PageContext {
  let sequence = 0;
  const pending = new Map<number, (data: Record<string, unknown>) => void>();
  const changeHandlers = new Set<() => void>();
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || !event.data || event.data.__rookWebMcp !== true) return;
    if (event.data.type === 'result') {
      const settle = pending.get(event.data.requestId); if (!settle) return;
      pending.delete(event.data.requestId); settle(event.data);
    } else if (event.data.type === 'toolchange') { changeHandlers.forEach(fn => fn()); }
  });
  function request(type: string, payload: Record<string, unknown> = {}): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const requestId = ++sequence;
      const timer = setTimeout(() => { pending.delete(requestId); reject(new Error('Bridge request timed out')); }, 3_000);
      pending.set(requestId, data => {
        clearTimeout(timer);
        if (data.ok) resolve(data.value);
        else { const error = data.error as { name?: string; message?: string }; reject(Object.assign(new Error(error?.message ?? 'Bridge error'), { name: error?.name })); }
      });
      window.postMessage({ __rookWebMcp: true, type, requestId, ...payload }, location.origin);
    });
  }
  return {
    getTools: () => request('getTools') as Promise<ToolHandle[]>,
    executeTool: (tool, args) => request('executeTool', { handle: tool.__rookHandle, args }) as Promise<string>,
    onChange: fn => changeHandlers.add(fn),
    offChange: fn => changeHandlers.delete(fn),
  };
}
function pageContext(hasBridge: boolean): { context: PageContext; native: boolean } | undefined {
  const raw = (document as Document & { modelContext?: NativeApi }).modelContext;
  const native = raw && !('__isWebMCPPolyfill' in raw) ? raw : undefined;
  if (native) return { context: nativeContext(native), native: true };
  return hasBridge ? { context: bridgeContext(), native: false } : undefined;
}
function definitionOf(tool: ToolHandle): Record<string, unknown> {
  const definition: Record<string, unknown> = { name: tool.name, description: tool.description, registration_id: crypto.randomUUID() };
  for (const field of ['title', 'inputSchema', 'annotations', 'outputSchema', 'origin'] as const) {
    if (tool[field] !== undefined && tool[field] !== null) definition[field] = tool[field];
  }
  // WebIDL attributes can live on the prototype; a bridge definition is
  // already plain JSON, so this round-trip is a harmless no-op there.
  return JSON.parse(JSON.stringify(definition));
}

  const root = globalThis as typeof globalThis & { __rookWebMcp?: { id: string; port: number; refresh(): void; stop(): void } };
  const prior = root.__rookWebMcp;
  if (prior?.id === environmentId && prior.port === port) return { rook: 'refreshed' };
  const page = window === window.top ? pageContext(hasBridge) : undefined;
  const context = page?.context;
  try {
    if (!context || !(await context.getTools()).length) {
      // Existing transport must publish its empty snapshot before closing.
      if (context) prior?.refresh(); else prior?.stop();
      return { rook: 'no_tools' };
    }
  } catch { prior?.stop(); return { rook: 'discovery_failed' }; }
  prior?.stop();
  let stopped = false, source: chrome.runtime.Port | undefined, token = '', lastSeen = 0, retry: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0, generation = 0, revision = 0, disconnects = 0, reconnects = 0, downSince = Date.now();
  // The dispatch map for the revision currently advertised to the server. A
  // call is fenced against sentRevision: a document that has since moved to a
  // newer revision refuses to execute using a handle from a superseded one,
  // and never re-derives a tool by name at execution time.
  let registrations = new Map<string, string>();
  let current = new Map<string, ToolHandle>(), sentNames = new Set<string>(), sentRevision = 0;
  const log = (outcome: string, downtimeMs = 0) => console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.connection', outcome, disconnects, reconnects, downtimeMs }));
  const identity = () => {
    const url = new URL(location.href);
    return 'web:' + url.host + (url.pathname.split('/').filter(Boolean).length ? '/' + url.pathname.split('/').filter(Boolean).join('/') : '');
  };
  const valid = () => !stopped && identity() === environmentId && window === window.top;
  let snapshots: Promise<void> = Promise.resolve();
  function snapshot() {
    // Enumerations and sends must never overlap: each diff builds on the last.
    snapshots = snapshots.then(publish, publish);
    return snapshots;
  }
  async function publish() {
    const attemptRevision = revision + 1, connection = generation, credential = token;
    if (!credential) return;
    try {
      const tools = await context!.getTools();
      if (!valid() || !credential || connection !== generation) return;
      const next = new Map(tools.map(tool => [tool.name, tool] as const));
      const added = [...next.keys()].filter(name => !sentNames.has(name)).map(name => definitionOf(next.get(name)!));
      const updated = [...next.keys()].filter(name => sentNames.has(name)).map(name => definitionOf(next.get(name)!));
      const removed = [...sentNames].filter(name => !next.has(name));
      if (!added.length && !updated.length && !removed.length) return;
      // Fresh handles take effect locally before the network send: a call that
      // arrives referencing the previous revision must already see the new one.
      registrations = new Map([...added, ...updated].map(tool => [tool.name as string, tool.registration_id as string]));
      revision = attemptRevision; current = next; sentNames = new Set(next.keys()); sentRevision = attemptRevision;
      // Serialize sends as well as reads so an older HTTP request cannot win.
      const response = await chrome.runtime.sendMessage({ type: 'webmcp-diff', environmentId, token: credential, revision: attemptRevision, added, updated, removed });
      if (!response?.ok) { lost(); return; }
      if (response?.ok && next.size === 0 && attemptRevision === sentRevision && connection === generation) controller.stop();
    } catch { log('snapshot_failed'); lost(); }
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
      if (!(await context!.getTools()).length) { controller.stop(); return; }
      if (!valid() || connection !== generation) return;
      const registration = await chrome.runtime.sendMessage({ type: 'webmcp-register', environmentId });
      if (!valid() || connection !== generation) return;
      if (!registration?.token) { lost(); return; }
      token = registration.token; revision = 0; sentRevision = 0; sentNames = new Set(); current = new Map();
      if (!(await context!.getTools()).length) { await snapshot(); return; }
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
          // Exact-registration dispatch: the handle retained from the revision
          // the server believed was current. A document that has since moved
          // on (sentRevision changed) refuses rather than re-deriving by name.
          if (call.revision !== sentRevision || call.registration_id !== registrations.get(call.tool_name)) {
            result = { ok: false, error: { code: 'tool_unavailable', message: 'The tool registration has changed since this call was issued.' } };
          } else {
            const tool = current.get(call.tool_name);
            try {
              if (!tool) result = { ok: false, error: { code: 'tool_unavailable', message: 'The tool is no longer registered in the owner document.' } };
              else result = { ok: true, value: await context!.executeTool(tool, call.args) };
            } catch (error) {
              const name = error instanceof DOMException ? error.name : (error as { name?: string } | undefined)?.name ?? '';
              const code = name === 'NotFoundError' ? 'tool_unavailable' : name === 'DataError' ? 'invalid_input' : name === 'AbortError' ? 'navigation' : 'tool_error';
              result = { ok: false, error: { code, message: 'The browser could not complete the tool execution.' } };
            }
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
    context?.offChange(changed); window.removeEventListener('pagehide', unload);
    if (root.__rookWebMcp === controller) delete root.__rookWebMcp;
  } };
  root.__rookWebMcp = controller;
  context.onChange(changed); window.addEventListener('pagehide', unload);
  // Suspended/discarded documents cannot promise availability. Watchdog and
  // deadline checks recover on resume without replaying earlier actions.
  void connect();
  return { rook: 'started', hasNativeContext: page!.native, identityMatches: identity() === environmentId, topFrame: window === window.top };
}
