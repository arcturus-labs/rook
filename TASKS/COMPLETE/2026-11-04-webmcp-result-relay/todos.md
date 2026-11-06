# Task execution: WebMCP result relay

Official task: `TASKS/COMPLETE/2026-11-04-webmcp-result-relay/webmcp-result-relay.md`
Artifact directory: `TASKS/COMPLETE/2026-11-04-webmcp-result-relay/`
Worker/session: `bb92dc4e-0172-4b80-96f3-5bf1fb61ef0b` (native async worker, `claude-bridge/claude-sonnet-5`, per user request). Prior Opus run stopped; existing partial changes handed off without discarding.
Worktree: `.worktrees/webmcp-result-relay`
Branch: `webmcp-result-relay`
Base: `41ada6fc672e8233e3f87bb7b8ac984880707b82` (clean main, refreshed before successful retry).

## Checklist

- [x] Orchestrator reviews agreed scope and relevant project guidance.
- [x] Create task and task-specific scope/execution records; user explicitly waived brainstorming.
- [x] Move planning directory to dated WIP and update links (orchestrator).
- [x] Verify clean committed main, provision matching branch/worktree and launch worker (orchestrator).
- [x] Worker verifies assigned branch/worktree, reads AGENTS.md, task records, applicable factory worker/integration references and relevant PRODUCT/ARCHITECTURE docs.
- [x] Add failing regression coverage for result relay, successful/error results, stale/foreign sender and token rejection, and network failures using existing test conventions. (Added by the interrupted Opus run; inherited, inspected and reused as-is — see `observers/chrome/tests/webmcp-owner.test.ts`, `webmcp-page.test.ts`, `webmcp-transport.test.ts`.)
- [x] Relay result submission via extension worker, reusing established ownership/message validation. Remove direct result fetch from injected script without relocating SSE or native tool execution. (Inherited implementation in `webmcp-page.ts`/`webmcp-owner.ts`/`worker.ts`, verified against the diff; no further edits needed.)
- [x] Preserve deadline/generation behavior, no replay, response semantics and privacy-safe diagnostics. (Unchanged call lifecycle/`document_token`/409 semantics on the service side; `message()` reuses the same sender/document/port re-eligibility checks as register/snapshot; diagnostics log only tab/outcome/status.)
- [x] Run Chrome observer tests/typecheck/build and affected service checks; record commands/results. See Validation below — all green on this Sonnet continuation session.
- [x] Update architecture; update and verify setup guide if installation/configuration/verification changes. `ARCHITECTURE/environment-service.md`, `ARCHITECTURE/external-observers.md`, `observers/chrome/README.md` updated by the inherited work; no `docs/rook-setup.md` install/config/verify step changed (no new ports, settings keys or setup steps), so it was correctly left untouched.
- [x] Independently operate built product with isolated home/nonproduction port: real browser native-WebMCP discovery, agent invocation, success and tool-error result delivery. Record journey, observable results and limits; mark blocked if unavailable. Done — see QA evidence below using `qa-browser.mjs` (extended with `install`/`call`/`tools`/`sleep` commands for hands-on driving) against isolated `ROOK_HOME`/`ROOK_PORT=18871`/`STUB_SITE_PORT=18872`.
- [x] Record outcome/evidence and commit implementation in assigned worktree. Report ready for parent acceptance; do not merge, archive or remove worktree until parent coordinates integration.

## Coordination

Worker writes only inside assigned worktree; parent owns main checkout/shared card. Report milestones/blockers via supervisor so parent can mirror progress. No remote push or production data/port use. Database task is out of scope.

## Validation (this continuation session, Sonnet 5.5)

Picked up a dirty worktree left by an interrupted Opus run (`a6c8639f-3f81-4f0c-9a08-815fb1c88450`): implementation, tests, architecture/README updates and `qa-browser.mjs` were already present uncommitted. Inspected the full diff against `webmcp-owner.ts`/`webmcp-page.ts`/`worker.ts`/tests/architecture before trusting it; found it coherent, minimal and consistent with the agreed scope (reuses the existing `message()` sender/document/token/port re-eligibility path shared with register/snapshot, no service/DB changes, generic diagnostics with no credential/result leakage). Kept it unmodified.

Commands run (branch `webmcp-result-relay`, this worktree):
- `cd observers/chrome && npm run typecheck` — pass.
- `cd observers/chrome && npm run build` — pass.
- `cd observers/chrome && npx playwright install chromium` then `npm test` — 118/118 pass, including the real-Chromium `webmcp-transport.test.ts` (native `document.modelContext`, built unpacked extension, asserts zero page-origin `/rook/webmcp/result` requests) and the new `webmcp-owner.test.ts` case for forged/stale/malformed result rejection.
- `cd service && npm ci && npm run typecheck && npm run build && npm test` — 69/69 pass. (First `npm test` run hit a transient node_modules corruption from a concurrent `npm ci` race with the lifecycle test's own tmp-copy install; `rm -rf node_modules && npm ci` fixed it and the rerun was clean — not a regression from this change.)

Independent product QA (not just tests/mocks): started the real service and stub site with an isolated home/port — `ROOK_HOME="$PWD/.rook-qa-relay" ROOK_PORT=18871 STUB_SITE_PORT=18872`, `scripts/run.sh` then `scripts/stub-site.sh start`. Extended the inherited `qa-browser.mjs` with `install [label] [fail]` (registers a real tool via `document.modelContext`, exactly as a site would), `call <value>` (invokes it through the real `/rook/webmcp/call-tool` HTTP API, never through the page), `tools` and `sleep`, keeping its existing `net`/`console`/`duplicate`/`close-owner` commands. Drove it with the built unpacked extension against `http://127.0.0.1:18872/project/no-file/doc` (cross-origin from the service):

- Success: `install first` → `call changed-through-rook` → HTTP 200 `{isError:false, content:{owner:"first", value:"changed-through-rook"}}`, and the real page's `document.title` observably changed to match.
- Error: `install second fail` (tool throws) → `call will-fail` → HTTP 500 generic `{code:"tool_error", message:"The browser could not complete the tool execution."}` with no site-specific detail.
- Both results were delivered through the extension background worker's own `POST http://127.0.0.1:18871/rook/webmcp/result` (captured via the worker's own fetch instrumentation), while the CDP-level network trace taken directly on the page target (`Network.requestWillBeSent`, independent of any extension code) showed only the page's `GET .../rook/webmcp/events` SSE connection — never a page-origin request to `/rook/webmcp/result`, confirming the fix for the reported cross-origin Chrome warning.
- Closing the owner tab (`close-owner`) then calling returned the existing `503 page_unavailable` (unchanged lifecycle semantics); a `duplicate` page picked up ownership on later navigation, consistent with the existing election/transfer behavior exercised by the automated Playwright test.
- Stopped `scripts/stub-site.sh stop` / `scripts/run.sh stop` and removed `.rook-qa-relay` (had to `chmod -R u+rwx` first — materialized capability directories are intentionally non-listable). `git status` confirmed no residue.

No database changes, no CORS relaxation, no edits to the inherited implementation/tests/docs were needed beyond this validation. `qa-browser.mjs` is task-local QA tooling, not shipped product code.

Residual risk: stale/forged-sender rejection was verified at the real sender-validation code path via the inherited `webmcp-owner.test.ts` unit test (mocked `chrome.*` APIs, real `WebMcpOwners.message()` logic) and indirectly by the real-browser ownership-transfer test; a manual real-browser replay-of-an-old-token attempt was not separately exercised live, since the code path is identical to the already-covered register/snapshot validation.
