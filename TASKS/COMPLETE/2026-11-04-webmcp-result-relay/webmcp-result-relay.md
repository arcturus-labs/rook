---
type: task
status: done
board_order: 4400
created: 2026-11-04
touched: 2026-11-04
status_history:
  - "2026-11-04 | created -> in-progress"
  - "2026-11-04 | in-progress -> blocked | async runner missing host dependencies"
  - "2026-11-04 | blocked -> in-progress | updated pi-subagents to 0.84.0; native async worker launched"
---

# Relay WebMCP results through the Chrome extension worker

Route tool results from the injected isolated-world script through the trusted extension background worker, rather than fetching localhost from the website context. Preserve ownership, document-token and call correlation protections. Keep SSE and native tool execution in the owner document. No database changes or broad CORS relaxation.

User explicitly waived brainstorming and authorized immediate implementation.

## Acceptance

- Successful and failed tool executions return through extension messaging and background HTTP.
- Validate sender/document ownership, environment, current token and port; reject stale or forged messages without forwarding.
- Preserve deadlines, no replay, generic diagnostics and privacy guarantees.
- Regression tests and independent running-product verification demonstrate cross-origin result delivery; report blocked if browser prerequisites prevent verification.
- Update affected architecture and setup guidance where applicable.

## Execution

Artifacts: `TASKS/COMPLETE/2026-11-04-webmcp-result-relay/`. See [outcome and manual validation](outcome.md).

User explicitly authorized local merge before their own manual check. Merged into main as `200c557`; extension rebuilt and all 118 Chrome tests/typecheck passed again on main. Production service/data were not touched. User accepted the combined result relay and subsequent extension-owned incoming transport on 2026-11-06. Orphaned worktree files and verified task-owned QA processes have been removed; see [final outcome](outcome.md).
Completed worker (accepted and integrated): `bb92dc4e-0172-4b80-96f3-5bf1fb61ef0b`, native async `worker` on `claude-bridge/claude-sonnet-5` (user requested Sonnet, not Opus). Previous Opus run `a6c8639f-3f81-4f0c-9a08-815fb1c88450` stopped; partial implementation preserved for Sonnet to inspect and continue. Worktree `.worktrees/webmcp-result-relay`, branch `webmcp-result-relay`, refreshed clean base `41ada6fc672e8233e3f87bb7b8ac984880707b82`. Scope includes regression tests and real cross-origin running-product QA; worker reports for parent acceptance without merging.

Implementation commit: `533c458`. Clean worker worktree. Worker reports 118/118 Chrome tests and 69/69 service tests, typechecks/builds passing. Real isolated service/extension QA demonstrated success and tool-error result delivery through worker HTTP with zero page-origin result requests; ownership loss returned `503 page_unavailable`. Evidence: [execution record](todos.md). Stale-token manual replay was not separately exercised live (unit validation and browser ownership transfer covered). Parent inspected implementation diff and evidence; subsequently integrated at user request.

Previous blocked launch: run `dbb3ec37-d0a2-4f56-9568-e8e05487b140`. Branch/worktree `webmcp-result-relay` / `.worktrees/webmcp-result-relay`, base `f1fc3f0887798ad6eb292fc80e11811dbd883b11`. Both checkouts verified clean after failed launch; no implementation edits.

Resolved infrastructure blocker: pi-subagents 0.76.1 incorrectly required chord after Pi removed that dependency. Updated only pi-subagents to 0.84.0; dependency resolution passes and the native async worker launched successfully.

Historical blocker: background runner reports host package `/opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent` lacks dependencies `@earendil-works/chord` and `@earendil-works/chord/context`. Repair runner prerequisites or obtain user approval for another execution mode before retrying.

User-requested retry: native async `worker` on `claude-bridge/claude-opus-5`, run `6b8511ce-bc0e-463b-bc39-63976e88f960`, failed before startup with the same missing-dependency error. Existing worktree fast-forwarded to clean committed main `3b44a014e108959b70640837c67932b891fa8b7c` before retry (only task bookkeeping changed since original base). Both checkouts verified clean after failure; no implementation or tests ran. No execution-mode fallback attempted.
