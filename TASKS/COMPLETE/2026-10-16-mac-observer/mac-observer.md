---
type: task
status: done
board_order: 5100
created: 2026-10-16
touched: 2026-10-16
source_issue: ""
tags: [macos, external-observers]
status_history:
  - "2026-10-16 | created -> todo (brainstorming started; not dispatch-ready)"
  - "2026-10-16 | todo -> blocked (planning approved; unrelated dirty main prevents dispatch)"
  - "2026-10-16 | blocked -> todo (user authorized backlog commit; clean base restored)"
  - "2026-10-16 | todo -> in_progress (native runtime worker launched; serial launcher, QA and review follow)"
  - "2026-10-16 | in_progress -> done (integrated 369fe6b; real-product QA and independent review pass; successor dispatch authorized)"
---

# Mac observer: application awareness and presence

## Desired outcome

Bring native Mac applications into Rook using the same staged progression as the Chrome observer: notice the environment first, then discover published knowledge, then connect callable behaviors. Reuse the existing web client; no separate native client UI is requested.

## Agreed direction

1. Implement and prove application observation/presence before capability discovery. Switching to an app should report its environment even if it publishes no artifacts. Use the existing activation API and service-owned expiry.
2. Reuse the Rook web client to inspect Mac environments. A native wrapper/embedded presentation is not required or decided.
3. In the serial successor task, discover native `Agent/agents.md`, authored skills, and SDEF paths/suites; no native llms.txt.
4. Materialize AppleScript as a small pointer/suite index for agent-owned execution, not a Rook execution adapter. App Intents, built-in MCP, and legacy dictionary extraction are deferred.

The user confirmed two serial tasks, planned together: this task implements awareness/presence only and must be working and committed separately before [mac-capabilities](../2026-10-16-mac-capabilities/mac-capabilities.md) implements capability detection, propagation, and explanatory AppleScript skills (agent-executed; no Rook execution bridge). App Intents are excluded for now. The user has concluded brainstorming and authorized TDD implementation, autonomous product QA, local integration, and immediate serial dispatch of capabilities once awareness is complete. No human QA gate.

## Acceptance criteria

- Foreground application observation reports `mac:<bundleId>` environment identities (following Old Rook's naming convention only) and suitable metadata through the existing activation API, including apps with no capabilities.
- Actual app switching is visible in the existing web client; periodic observation, sleep/wake, quitting, observer/service restart, and service outages follow agreed lifecycle semantics.
- Script-managed per-user Swift helper; app-level only; no Accessibility, native client, login startup, or document/window inspection. Exclude non-user-facing/system/internal Rook surfaces; browser app/page presence may coexist. Use current-focused-only refresh and shared lifecycle/configuration names. Target and verify this Mac without claiming broader untested support.
- Automated tests and an isolated real-Mac product check prove the agreed behavior without seeding or altering production data.
- No capability execution, new manifest standard, native client UI, or later-stage adapter is silently included in observation-first scope.

## Planning

Completed artifacts: `TASKS/COMPLETE/2026-10-16-mac-observer/`. Integrated awareness `369fe6b`; component ancestry recorded at `97195e9`.

- [Brainstorm and inline questions](brainstorm.md)
- [Approved TDD execution plan](todos.md).

Collect `capabilities-findings.md` for the successor. Final checklist explicitly reminds the orchestrator to dispatch mac-capabilities immediately after awareness integration; successor begins by reading these findings.

## Dispatch gate

User authorized the separate backlog commit, now `81856b4`; clean-main gate restored. Planning is complete. [Dispatch/ownership board](dispatch.md) defines serial native-runtime and launcher component worktrees, then `.worktrees/mac-observer` integration/real QA and fresh read-only review. Orchestrator provisions all from committed clean main. Runtime/launcher workers own separate contracts; integration cannot silently rewrite component behavior. After accepted local integration and findings handoff, launch mac-capabilities without another human QA gate. Native runtime restarted at user request on `mac-observer-runtime` at base `567652c`, async workflow `7215faa0-1d4e-4e2b-bcda-f3e6bc94ac90`, `worker` / `openai-codex/gpt-6.1-sol:medium`. Prior Opus run stopped cleanly without changes. Timeout/rate-limit fallback: `claude-bridge/claude-sonnet-5-5:medium`. See dispatch board for ownership and next trigger.
