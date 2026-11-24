// Serialized by chrome.scripting.executeScript into the page's main world: keep
// every runtime dependency inside installPackage, and pass any other data
// through its arguments (closures over module scope do not survive this
// serialization). It runs one store-held package and answers with the log
// events the extension worker records; the worker never learns the script's
// result and nothing here leaves the page.
//
// Package contract: the script text is the body of an async function with one
// parameter, `signal`. It must pass that signal to every
// `document.modelContext.registerTool` call and resolve once the tools are
// registered. Throwing or rejecting is failure. After a failed attempt the signal
// is aborted, which unregisters whatever that attempt registered; after success
// it is kept for the life of the document.
//
// When the document has no `document.modelContext` of its own, an attempt first
// installs `polyfillSource` (the bundled, pinned upstream fallback; see
// src/webmcp-polyfill-source.ts) before evaluating the package. The fallback
// never replaces a native or page-provided context, so this never changes
// behavior where one already exists; installation is remembered document-wide
// so later packages and attempts do not repeat it.
export interface PageInjection { name: string; store: string; hash: string; script: string }
export type InjectionCategory = 'script_error' | 'timeout' | 'unsupported' | 'not_ready';
export interface InjectionEvent {
  outcome: 'installed' | 'retry' | 'gave_up' | 'skipped';
  attempt: number;
  category?: InjectionCategory;
  delayMs?: number;
}

export async function installPackage(injection: PageInjection, polyfillSource: string): Promise<InjectionEvent[]> {
  // Roughly 1, 2, 4, 8, 16 and 30 seconds: a minute of retries after the first attempt.
  const delays = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000];
  const attemptTimeoutMs = 10_000;
  type Marker = { hash: string; state: 'installing' | 'installed' | 'gave_up' };
  // The polyfill marker is document-wide, shared by every package: it dies with
  // the document, installing more than once is harmless (the bundled polyfill is
  // itself idempotent and never replaces a native or page-provided context), and
  // a successful or failed outcome is remembered so later packages do not retry it.
  const root = globalThis as typeof globalThis & { __rookInjectables?: Record<string, Marker>; __rookWebMcpPolyfill?: 'installed' | 'failed' };
  const markers = root.__rookInjectables ??= {};
  function hasModelContext(): boolean { return !!(document as Document & { modelContext?: unknown }).modelContext; }
  function installFallbackPolyfill(): boolean {
    if (hasModelContext()) return true;
    if (root.__rookWebMcpPolyfill === 'failed') return false;
    if (root.__rookWebMcpPolyfill !== 'installed') {
      try { new Function(polyfillSource)(); } catch { root.__rookWebMcpPolyfill = 'failed'; return false; }
    }
    const installed = hasModelContext();
    root.__rookWebMcpPolyfill = installed ? 'installed' : 'failed';
    return installed;
  }
  const key = `${injection.store}/${injection.name}`;
  const events: InjectionEvent[] = [];
  if (markers[key]?.hash === injection.hash) return [{ outcome: 'skipped', attempt: 0 }];
  const marker: Marker = markers[key] = { hash: injection.hash, state: 'installing' };

  const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
  async function attempt(signal: AbortSignal): Promise<InjectionCategory | undefined> {
    if (!installFallbackPolyfill()) return 'unsupported';
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (...args: string[]) => (signal: AbortSignal) => Promise<unknown>;
      const run = new AsyncFunction('signal', injection.script)(signal);
      // An attempt that outlives its timeout may settle later; that result is ignored.
      run.catch(() => {});
      await Promise.race([run, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new DOMException('Attempt timed out', 'TimeoutError')), attemptTimeoutMs); })]);
      return undefined;
    } catch (error) {
      const name = (error as { name?: string } | undefined)?.name;
      // A page's CSP can forbid evaluating text; that is a limit of the page.
      if (name === 'EvalError') return 'unsupported';
      if (name === 'TimeoutError') return 'timeout';
      return document.readyState === 'complete' ? 'script_error' : 'not_ready';
    } finally { clearTimeout(timer); }
  }

  for (let index = 0; index <= delays.length; index++) {
    const controller = new AbortController();
    const category = await attempt(controller.signal);
    if (!category) {
      marker.state = 'installed';
      events.push({ outcome: 'installed', attempt: index + 1 });
      return events;
    }
    // The failed attempt's registrations go before the next attempt can collide with them.
    controller.abort();
    if (index === delays.length) {
      marker.state = 'gave_up';
      events.push({ outcome: 'gave_up', attempt: index + 1, category });
      return events;
    }
    events.push({ outcome: 'retry', attempt: index + 1, category, delayMs: delays[index] });
    await sleep(delays[index]!);
  }
  return events;
}
