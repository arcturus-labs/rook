# Outcome: WebMCP result relay

Integrated locally into main as `200c557` at the user's explicit request, before their own follow-up manual check. No remote push, service restart, production data change, or CORS relaxation.

Tool results now travel from the isolated-world script through extension messaging to the trusted background worker, which revalidates ownership and submits HTTP. SSE and tool execution remain in the owner document.

## Verification

- Main: `cd observers/chrome && npm run typecheck && npm run build && npm test` passed, 118/118 tests including real Chromium transport coverage.
- Worker evidence in [todos.md](todos.md): independent isolated-service/browser journey proved successful and failing tool results, background-worker HTTP delivery, zero page-origin result POSTs, and owner loss returning `503 page_unavailable`. Worker also reported all 69 service tests passing.
- Manual stale-token replay was not separately exercised live; automated sender/token rejection coverage passed.

## Final acceptance and follow-up

The result relay alone retained page-origin SSE. The subsequent [extension-owned incoming transport](../2026-11-06-webmcp-extension-transport/outcome.md), implemented as `6e95617`, moved that remaining connection into the extension. On 2026-11-06 the user confirmed the combined fix works perfectly. Both tasks are accepted and finished.

The relay branch was already merged/deleted and its Git worktree deregistered. Final cleanup stopped the verified leftover isolated service, fixtures and synthetic test runner/child, removed the orphaned directory and `.worktrees/`, and confirmed only main remains. Production was untouched.

## Original result-only walkthrough (historical)

The SSE/site-permission behavior below describes this first slice, not the final combined implementation. Use the linked follow-up outcome for current verification.

1. Main's extension was rebuilt with `cd observers/chrome && npm run build`.
2. In `chrome://extensions`, verify Rook is loaded from this checkout's `observers/chrome`, then click Reload.
3. Refresh the website tab that publishes WebMCP tools; restore/reinject site-provided tools if refresh removes them. Existing tabs need the new injected code.
4. With the user's existing local service running, ask the agent to rediscover that environment through Rook and invoke a harmless tool with an observable result. Check that both the page action and returned result agree, without a timeout.
5. For transport proof, open the extension service-worker DevTools from `chrome://extensions`, enable Network recording, then invoke another tool. Expect `POST /rook/webmcp/result` with a successful HTTP response in the worker and diagnostic outcome `result_relayed`. Do not share token-bearing payloads or private tool results.
6. In the website's Network panel, expect no page-origin POST to `/rook/webmcp/result`. An SSE request to `/rook/webmcp/events` is still expected; this change does not remove all website-to-localhost traffic or Chrome local-network permission requirements.
7. If a safe deliberately failing tool is available, verify the agent receives a bounded generic error rather than hanging. Do not intentionally trigger consequential actions just to test errors.

Final combined user acceptance is recorded above; no manual acceptance gate remains.
