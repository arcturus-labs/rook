# WebMCP browser feasibility evidence (section 3 gate)

Real-browser verification against the installed Chrome, before any transport plumbing. Every claim here was reproduced against a real headed Chrome instance driven over the DevTools Protocol (CDP); raw probe scripts and ignored runtime homes are retained under `.rook-demo/feasibility/` (gitignored). This document is the durable record.

## Environment

- Chrome: **155.0.8059.40** (stable channel, macOS), verified via `Browser.getVersion` over CDP.
- Node: **v26.4.0**.
- Upstream: WebMCP is an **Origin Trial** live since Chrome 149, plus a local-development flag. See [implementation-status.md](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md).

## Gate 1 — API availability and shape

`document.modelContext` is **not** enabled by default in Chrome 155. It requires the local-development flag. The `chrome://flags/#enable-webmcp-testing` entry maps to the Blink base feature `blink::features::kWebMCP` (feature name `WebMCP`, `origin_trial_feature_name: "WebMCP"`), so the command-line equivalent is:

```
--enable-features=WebMCP
```

- Without any flag, on a real `http://127.0.0.1` origin: `'modelContext' in document === false`, `typeof document.modelContext === 'undefined'`.
- With `--enable-features=WebMCP`: `typeof document.modelContext === 'object'`, and the prototype exposes exactly `registerTool`, `getTools`, `executeTool`, plus the `ontoolchange` event-handler attribute. The spec additionally defines `toolactivated` and `toolcancel` events (spec text below).

`--enable-webmcp-testing` passed as a raw command-line switch does **not** enable the API; the base-feature override `--enable-features=WebMCP` does.

Authoritative spec (W3C WebML CG, `index.bs`):

```idl
[Exposed=Window, SecureContext]
interface ModelContext : EventTarget {
  Promise<undefined> registerTool(ModelContextTool tool, optional ModelContextRegisterToolOptions options = {});
  Promise<sequence<RegisteredTool>> getTools(optional ModelContextGetToolOptions options = {});
  Promise<DOMString> executeTool(RegisteredTool tool, optional object inputObject, optional ModelContextExecuteToolOptions options = {});
};
```

Critical shape corrections versus earlier historical notes:

- `executeTool` takes a **`RegisteredTool` object** (the value returned by `getTools()`), **not a tool-name string**. Passing a name string throws `TypeError: The provided value is not of type 'RegisteredTool'`.
- `executeTool` resolves to a **`DOMString`** (the stringified tool result), not a structured object.
- `RegisteredTool` is `{ name, title, description, inputSchema, window (Window handle), origin, annotations }`. The `window` handle must never be serialized; it is what `executeTool` uses to target the owning document.
- `ToolAnnotations` is `{ readOnlyHint, untrustedContentHint, consequentialHint, debugging }` (booleans).
- Registration rejects on empty `name`/`description`, duplicate name, or invalid `inputSchema`.
- Result stringification is "serialize a JavaScript value to a JSON string": object returns come back as JSON text (e.g. `{"doubled":42}`); primitive returns come back as their string form (number `42` → `"42"`, string `'abc'` → `abc`, i.e. `String(v)` for non-objects). The content script therefore relays the raw string and the service best-effort parses it.

## Gate 2 — execution-world access (main vs isolated)

Content scripts run in an isolated world by default. Verified via `Page.createIsolatedWorld` (the CDP analogue of a content-script isolated world):

- The **tool map is per-document and shared across worlds.** A tool registered in the main world is visible to, and executable from, the isolated world: isolated `getTools()` returned `["main_tool"]`, and isolated `executeTool(main_tool, {x:21})` resolved to `{"doubled":42}` (the main-world `execute` callback ran).
- Native `document.modelContext` is a DOM interface attribute, visible in **both** worlds (`'modelContext' in document === true` in the isolated world).
- An **expando property** set on the main-world `document` object is **not** visible in an isolated world (verified with `Object.defineProperty(document, 'myExpando', …)`: isolated `'myExpando' in document === false`).

Consequence: the observer's content script can discover and execute native WebMCP tools from a normal isolated world with **no** main-world script injection.

## Gate 3 — native vs polyfill

`agentcathq/webmcp-react` v1.2.1 (published on npm as `webmcp-react`) installs a fallback polyfill only when native support is absent. The polyfill marks its object with `__isWebMCPPolyfill = true` and defines `document.modelContext` as an **own property** on the main-world `document`.

Therefore, by Gate 2:

- Native `document.modelContext` is visible to an isolated-world content script; the webmcp-react **polyfill is not** (it is an expando on the main-world document).
- Detection is precise: `document.modelContext && !('__isWebMCPPolyfill' in document.modelContext)` is native; the `__isWebMCPPolyfill` marker identifies webmcp-react's polyfill; absence of `document.modelContext` means no WebMCP.
- The fixture (built on webmcp-react) registers **natively** when the QA browser runs with `--enable-features=WebMCP`, and the observer discovers those native tools. With the flag absent, webmcp-react falls back to its polyfill, which the isolated-world observer does not see — so the observer correctly reports **no tools** without failing ordinary observation. Fixture success alone is therefore not proof of native support; the QA run must use the flag and the fixture/observer must surface native-vs-polyfill state.

## Gate 4 — iframe filtering

`getTools()` returns the top-level document's tools **plus same-origin descendant iframe tools**. Each `RegisteredTool` carries `window` and `origin`; `tool.window === window` cleanly selects only the top-level document's own tools (verified: an iframe-registered `iframe_tool` had `isTopWindow: false`, `sameOriginAsTop: true`). Discovery filters to `tool.window === window` so iframe tools (including colliding names) are never silently included.

## Gate 5 — tool failure and result semantics

- A tool whose `execute` callback rejects produces a DOMException with a **generic** message; the site's exception detail is not leaked (observed `UnknownError` with message `Tool was executed but the invocation failed. For example, the script function threw an error`; the spec maps rejected callbacks to `OperationError`). The content script treats any `executeTool` rejection as a structured tool failure.
- Spec-defined tool-execution error names: `NotFoundError` (tool gone), `DataError` (invalid input), `OperationError` (rejected/unserializable result), `AbortError` (target document unloaded). These map directly onto Rook's structured tool-result errors; no automatic retry/replay.
- `toolchange` fires on registration change (verified: three registrations produced three `toolchange` events).

## Gate 6 — page-held SSE to isolated loopback

`EventSource` from a page to the loopback service at a **different port** is cross-origin and therefore requires CORS. Verified from both the main world and an isolated world:

- With `Access-Control-Allow-Origin: *` (and `text/event-stream`): `onopen` fires and a pushed `hello` event delivers its data — **SSE works**.
- Without CORS headers: the connection fails with `readyState === 2` (CLOSED).

The service's SSE endpoint must therefore emit `Access-Control-Allow-Origin` (loopback-only service; `*` is acceptable). Loopback `http://127.0.0.1` satisfies the API's `SecureContext` requirement (potentially-trustworthy origin), so registration/execution work over loopback.

## Conclusions

All six gates pass with the documented constraints. The architecture selected in the brainstorm is implementable without a bridge or Playwright execution path:

1. QA/demo Chrome must launch with `--enable-features=WebMCP` (or the `enable-webmcp-testing` flag via `chrome://flags`); Chrome version alone is insufficient.
2. The content script runs in the default isolated world and uses native `document.modelContext` directly.
3. Discovery filters to `tool.window === window` (top-level document only), excludes `window` handles from serialization.
4. The service SSE endpoint sends CORS headers; page-held SSE to loopback works.
5. Without the flag, webmcp-react's polyfill is invisible to the observer, which reports no tools (correct degradation).
