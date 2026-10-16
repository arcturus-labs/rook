# Outcome: Discover WebMCP tools before injecting the connection script

Status: complete and merged into `main` as `a352102` (branch tip `6922779`). Closed on 2026-10-16 at the user's direction **without the branded-Chrome QA**, which was never performed.

## What shipped

The Chrome observer now runs a short-lived, network-free probe in the elected document's isolated world and injects the full WebMCP connection script only when that same live document exposes at least one native top-level WebMCP tool. Empty, unsupported, polyfill-only, iframe-only and failed-probe documents get no connection script, registration or page-origin request to local Rook, so Chrome no longer asks unrelated sites for local-network access. Tools registered later are picked up by the next refresh; losing the last tool clears the snapshot and closes the transport. Per-tab pending discovery is deduplicated, native reads time out after 3 s, results older than 5 s are ignored, and discovery is independent of the owner/message queue.

## Validation (re-run on current main, 2026-10-16)

```sh
cd observers/chrome && npm test && npm run typecheck && npm run build   # 117/117, pass, pass
```

The worker originally reported 35 passing tests for the change. The regression test "empty, unsupported, polyfill, frame-only and failed discovery never register or open transport" covers the main behavior.

## Not verified (stated, not hidden)

- No branded-Chrome check that an empty page without a prior local-access grant triggers **no** permission prompt.
- PizzaMaker was not re-checked for seven tools or `scripts/check-chrome-webmcp.sh --live`.
- Automated browser fixtures are isolated Chromium, which is not proof for branded Chrome.

## Cleanup

Card and planning artifacts archived here; the `.worktrees/webmcp-discovery-before-injection` worktree and branch were removed after confirming the branch was fully merged and clean.
