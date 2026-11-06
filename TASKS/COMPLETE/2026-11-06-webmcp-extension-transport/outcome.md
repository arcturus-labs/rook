# Outcome: extension-owned incoming WebMCP transport

Implemented directly on main at the user's explicit request. No worker/worktree, remote push, production restart, settings change or production-data access for this task.

## Change

- Incoming SSE now uses streaming fetch in the extension worker. The injected isolated script has no network API calls.
- A document-bound runtime Port forwards events. Stream authorization reuses extension/frame/tab/document/identity/token checks; the network destination comes only from the stored owner.
- Document pings every five seconds keep MV3 active through actual Port messages. Port loss, network failure or either side's 45-second heartbeat silence closes fetch. Recovery re-registers with a fresh credential; no call/result replay.
- SSE parsing handles chunked UTF-8, LF/CRLF, unknown events and a 2 MiB buffer limit. Native execution and deadline/generation checks remain in the owner document.
- No manifest permissions, database, service API, or CORS policy changes. Service source change is a transport comment only.

## Checks

- Red-first test proved the old injected EventSource violated the no-page-network contract.
- `cd observers/chrome && npm run typecheck && npm run build && npm test`: 123/123 passed.
- Real Chromium transport test repeated separately: passed. Covers successful dispatch, dynamic removal/re-registration, duplicate ownership transfer, service restart, forced MV3 worker-target termination and fresh-token recovery, plus hermetic HTTPS discovery/execution with local/loopback permissions explicitly denied. Asynchronous closure can first settle an in-flight request as `disconnect`; the test waits for final `page_unavailable` rather than assuming synchronous teardown.
- `cd service && npm run typecheck && npm run build && npm test`: 69/69 passed.
- `git diff --check`: passed.

## Independent running-product QA (not the test suite)

Started the real service with `ROOK_HOME="$PWD/.rook-qa-extension-transport" ROOK_PORT=18873 scripts/run.sh`. Used native agent_browser in a separate fresh Chrome-for-Testing session, loaded the built unpacked extension from main, enabled Developer mode, and saved port 18873 through the real options UI (read back from extension storage).

Visited the real public HTTPS PizzaMaker demo. Browser launch denied permission prompts. A deliberate read-only page fetch to `/rook/client/` failed with TypeError and both local-network-access and loopback-network queried as `denied`. Reloaded the page, then:

1. `scripts/check-chrome-webmcp.sh --port 18873 --live`: found seven tools, HTTP 200 and `liveVerified: true` for empty-argument `set_pizza_size` (no page state change).
2. Invoked `set_pizza_size` with `{"size":"Large"}` through Rook's HTTP API. Returned `Set pizza size to Large.`; independently read the page DOM and saw `Large`.
3. Cleared the page network diagnostic buffer before invocation. Native Network capture showed zero `/rook/` requests. Page resource timing also showed no localhost requests after reload. Permissions remained denied. [Sanitized browser evidence](public-site-evidence.json).
4. Registered an isolated QA-only throwing native tool in that fresh page; called it through Rook. HTTP 500, `tool_error`, private error marker absent from both response and service logs. Aborted its registration, leaving the seven original tools.
5. Re-ran the seven-tool live checker successfully after extended browser operation, without opening worker DevTools (no debugger-dependent keepalive).

Updated and followed the affected setup-guide browser installation/options and PizzaMaker verification steps, using isolated settings instead of production defaults. The guide and Chrome SETUP now explicitly say no website local-access grant is needed.

Closed the owned browser session, stopped only the isolated managed service, and removed only its disposable QA home. The user's normal browser/service/settings were untouched. Actual machine sleep/lock/freeze was not manually induced; watchdog coverage and forced-worker/browser lifecycle checks cover recovery paths, not a guarantee of availability while a page cannot run.

## Final user acceptance and cleanup

On 2026-11-06, the user confirmed: “Okay, this all works perfectly.” Task accepted and finished; implementation commit `6e95617`.

Removed the orphaned `webmcp-result-relay` directory left by the earlier partial Git worktree removal. Verified its branch tip `c7d6211` is an ancestor of main; its branch and Git worktree registration were already gone. Before deletion, stopped the isolated managed service on port 17771 through its ownership-checked launcher and identity-verified leftover fixture/test processes (ports 17772/49787 and the synthetic Mac-observer test runner/child). Confirmed all those PIDs and listeners exited. No normal service or browser was stopped. The extension-transport QA session/home had already been cleaned up.

After cleanup, only the canonical main checkout remains in `git worktree list`, only `main` remains locally, and `.worktrees/` no longer exists. No pending task QA or integration gate remains.

## Reusable verification after updating

The extension is already rebuilt on main. In the user's Chrome profile:

1. Reload Rook at `chrome://extensions`.
2. Refresh PizzaMaker too, replacing the old page-held transport.
3. Leave the website's local/loopback permission blocked; keep Rook extension site access enabled.
4. Run `scripts/check-chrome-webmcp.sh --port <your-service-port> --live`, or ask the agent to use a harmless pizza tool.
5. Worker Network should contain `/rook/webmcp/events` and `/rook/webmcp/result`; a fresh website Network capture should contain neither.

Chrome lifetime reference: https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle (Chrome 114+: sending long-lived messages keeps the worker alive; opening a Port alone does not).
