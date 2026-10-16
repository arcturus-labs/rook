---
type: task
status: blocked
board_order: 5100
created: 2026-10-16
touched: 2026-10-16
source_issue: ""
tags: [macos, external-observers]
status_history:
  - "2026-10-16 | created -> todo (brainstorming started; not dispatch-ready)"
  - "2026-10-16 | todo -> blocked (planning approved; unrelated dirty main prevents dispatch)"
---

# Mac observer: application awareness and presence

## Desired outcome

Bring native Mac applications into Rook using the same staged progression as the Chrome observer: notice the environment first, then discover published knowledge, then connect callable behaviors. Reuse the existing web client; no separate native client UI is requested.

## Agreed direction

1. Implement and prove application observation/presence before capability discovery. Switching to an app should report its environment even if it publishes no artifacts. Use the existing activation API and service-owned expiry.
2. Reuse the Rook web client to inspect Mac environments. A native wrapper/embedded presentation is not required or decided.
3. In the serial successor task, discover native `Agent/agents.md`, authored skills, and SDEF paths/suites; no native llms.txt.
4. Materialize AppleScript as a small pointer/suite index for agent-owned execution, not a Rook execution adapter. App Intents, built-in MCP, and legacy dictionary extraction are deferred.

The user confirmed two serial tasks, planned together: this task implements awareness/presence only and must be working and committed separately before [mac-capabilities](mac-capabilities.md) implements capability detection, propagation, and explanatory AppleScript skills (agent-executed; no Rook execution bridge). App Intents are excluded for now. The user has concluded brainstorming and authorized TDD implementation, autonomous product QA, local integration, and immediate serial dispatch of capabilities once awareness is complete. No human QA gate.

## Acceptance criteria

- Foreground application observation reports `mac:<bundleId>` environment identities (following Old Rook's naming convention only) and suitable metadata through the existing activation API, including apps with no capabilities.
- Actual app switching is visible in the existing web client; periodic observation, sleep/wake, quitting, observer/service restart, and service outages follow agreed lifecycle semantics.
- Script-managed per-user Swift helper; app-level only; no Accessibility, native client, login startup, or document/window inspection. Exclude non-user-facing/system/internal Rook surfaces; browser app/page presence may coexist. Use current-focused-only refresh and shared lifecycle/configuration names. Target and verify this Mac without claiming broader untested support.
- Automated tests and an isolated real-Mac product check prove the agreed behavior without seeding or altering production data.
- No capability execution, new manifest standard, native client UI, or later-stage adapter is silently included in observation-first scope.

## Planning

Planning directory: `TASKS/WIP/mac-observer/`.

- [Brainstorm and inline questions](../WIP/mac-observer/brainstorm.md)
- [Approved TDD execution plan](../WIP/mac-observer/todos.md).

Collect `capabilities-findings.md` for the successor. Final checklist explicitly reminds the orchestrator to dispatch mac-capabilities immediately after awareness integration; successor begins by reading these findings.

## Dispatch gate

Planning is complete; no worker/branch/worktree assigned yet. Main contains pre-existing unrelated edits in `BACKLOG/agent-plugins.md` and `BACKLOG/environment-service.md`. Project policy requires clean committed main before worktree provisioning. Preserve these edits; do not stash, discard, or silently include them in the planning commit. Await an authorized disposition, then provision `.worktrees/mac-observer` / `mac-observer`, launch the worker async, and continue serially without another human QA gate.
