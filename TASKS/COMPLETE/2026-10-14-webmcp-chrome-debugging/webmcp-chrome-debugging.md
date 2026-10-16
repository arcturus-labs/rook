---
type: task
status: done
board_order: 310
created: 2026-10-14
touched: 2026-10-14
source_issue: ""
tags: [chrome-extension, webmcp, debugging]
status_history:
  - "2026-10-14 | in_progress -> done (production Chrome and live server verified)"
  - "2026-10-14 | todo -> in_progress (direct execution authorized)"
  - "2026-10-14 | created -> todo (planning)"
---

# Diagnose WebMCP discovery failure in Chrome

## Desired outcome

Identify and fix why Rook's Chrome extension does not register WebMCP tools on the user's Chrome demo pages, despite native WebMCP tools being present and ordinary environment observation working. Base any fix on observed diagnostics or a reproducible failure, not an unverified assumption.

## Acceptance criteria

- [x] Locate the failing stage among owner election, script injection, page-side WebMCP discovery, runtime messaging, service registration, and capability snapshot persistence.
- [x] Reproduce the failure in the user's Chrome or document the exact limitation that prevents reproduction; do not treat Playwright Chromium success/failure as proof about branded Chrome.
- [x] Implement a validated fix if the cause is in Rook; otherwise record a concrete next action or external blocker.
- [x] Verify PizzaMaker tools are present in the Rook environment detail response after the fix, and run the relevant observer tests/typecheck/build.
- [x] Record evidence, the final cause (or remaining unknown), and any user/profile steps needed to confirm success.

## Planning artifacts

Completed artifacts: `TASKS/COMPLETE/2026-10-14-webmcp-chrome-debugging/`

## Planning and implementation checklist

- [x] Review relevant PRODUCT/ and ARCHITECTURE/ guidance.
- [x] Review existing brainstorm; record the user authorization for direct execution and production QA.
- [x] Populate execution checklist; handle the task directly without dispatch.
- [x] Implement the fix directly in an isolated worktree and maintain task progress.
- [x] Run agreed tests and independent product QA.
- [x] Record outcome and evidence; move this card (and its planning artifacts) from `TASKS/KANBAN/` into `TASKS/COMPLETE/2026-10-14-webmcp-chrome-debugging/`.

## Notes / activity

- Fixed a shared queue stall: Chrome left script injection pending for an earlier frozen tab, blocking later injections and registration messages. Injection/teardown now run independently with pending startup deduplication.
- Production Chrome saved all seven PizzaMaker tools through Rook at port 7665. Chrome local/loopback permission was also required for SSE; the user authorized Allow.
- Verified a no-change native call through the production server: HTTP 200, isError=false. No server restart or seed was needed.
- Added [setup instructions](../../../observers/chrome/SETUP.md), [Chrome console checks](../../../observers/chrome/check-setup.js), and [scriptable server/live checks](../../../scripts/check-chrome-webmcp.sh).
- Evidence and limits are recorded in [outcome.md](outcome.md). Prior unverified document-ID diagnosis remains retracted in [brainstorm.md](brainstorm.md).
