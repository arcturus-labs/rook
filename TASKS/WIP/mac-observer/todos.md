# Task execution: Mac observer — application awareness and presence

Official task: [mac-observer](../../KANBAN/mac-observer.md)
Planning directory: `TASKS/WIP/mac-observer/`
Worker/session: serial native-runtime → owned-launcher → integration/QA → read-only review; see [dispatch board](dispatch.md)
Worktrees: `.worktrees/mac-observer-runtime`, `.worktrees/mac-observer-lifecycle`, `.worktrees/mac-observer` (orchestrator-provisioned)
Branches: `mac-observer-runtime`, `mac-observer-lifecycle`, `mac-observer`
Base commit: record at provisioning, after committed planning and clean main

Brainstorming is complete. The user authorized autonomous TDD implementation, automated product QA, local integration, then immediate serial dispatch of mac-capabilities. No human walkthrough/QA gate. Update checkboxes with actual evidence, not intentions. Preserve prior brainstorm history; the final agreements and this checklist override earlier proposals.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator inspected current lifecycle/configuration/client and Old Rook identity/filtering for reference, without copying its implementation.
- [x] Create TASKS/WIP/mac-observer/brainstorm.md and TASKS/WIP/mac-observer/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User concluded planning and authorized serial execution.
- [x] Review all TASKS/WIP/mac-observer documents (worker), plus mac-capabilities plan for handoff context only. ~ Integration read all current WIP documents and successor checklist.
- [ ] Before worker launch: verify clean, committed main; create matching branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or implement from main (worker). ~ Integration confirmed clean mac-observer at 429cb73 in assigned worktree.
- [ ] Confirm agreed scope is manageable; escalate only genuine product/security blockers, resolve reversible implementation details directly.

### 1. TDD: foreground identity and eligibility

- [ ] Add failing tests around a platform-independent observation policy before implementing it: `mac:<CFBundleIdentifier>`, display-name metadata, missing bundle ID, repeated focus, excluded app, and browser/native coexistence.
- [ ] Implement a small per-user Swift background helper under `observers/mac/`, using NSWorkspace activation notifications/current foreground query; no native client, menu-bar UI, launch-at-login, or Accessibility permission.
- [ ] Keep scope app-level: no window titles, document paths/content, screenshots, Accessibility tree, historical membership, or richer contexts. Use the existing web client unchanged.
- [ ] Filter regular user-facing applications, login/lock/system surfaces, and internal Rook identities; excluded foreground must not keep refreshing the last eligible app. Do not copy Old Rook's debounce/dwell, title polling, execution bridge, or public logging of sensitive context.
- [ ] Test native adapter seams with fakes; use NSWorkspace APIs rather than shell process-name guessing. Target this Mac first and document actual tested platform/toolchain support without unnecessary architecture restrictions.

### 2. TDD: reporting, refresh, and lifecycle

- [ ] First write failing transport/clock/lifecycle tests for immediate eligible activation, startup observation, current-focused-only periodic refresh, rapid switches, outage/drop, quit, wake, lock, and unlock. Prove stale async work cannot invent or refresh a formerly focused app.
- [ ] POST ordinary `{environment_id, metadata}` to the configured loopback `/rook/environments/activate`; capabilities are not required and are not discovered in this task.
- [ ] Use the shared configuration precedence for ROOK_HOME/ROOK_PORT/LOG_LEVEL rather than a conflicting Swift YAML/env parser. Observer period uses `OBSERVER_REACTIVATE_PERIOD_SECONDS`, default 60 seconds; validate positive bounded seconds and share lifecycle names/semantics with Chrome, without copying Chrome's alarm-only 30-second minimum. Choose/document the smallest safe settings-resolution boundary and test it.
- [ ] Honor startup/wake re-observation, no reporting while locked/asleep, service-owned TTL/GC expiry, and no deactivation, retained presence sets, retry queue, or actions. Failed reports are dropped; the next current observation can recover.
- [ ] Keep useful content-free native diagnostics and bounded requests. Do not log metadata, private paths/content, or raw parser/HTTP failure payloads.

### 3. TDD: script-managed lifecycle

- [ ] Add failing tests for explicit observer start/status/stop, idempotence, stale ownership, wrong checkout/home, and isolated configurations before implementing scripts.
- [ ] Add a thin root `.sh` command and supporting code under `scripts/lib/` if needed; update `scripts/README.md`. Start/stop only the selected owned helper, never kill processes merely by name/port; avoid changing production service startup semantics incidentally.
- [ ] Test build/bootstrap and configuration propagation; do not require a human permission grant for foreground identity.
- [ ] Update `observers/mac/` setup/build/test instructions plus terse PRODUCT/ and ARCHITECTURE/ documentation. Clearly label capabilities as the next task, not already implemented.

### 4. Automated validation and independent real-product QA

Integration checkpoint: native 10 tests/release/HTTP smoke, client ci/typecheck/build, service typecheck/build passed. Default service suite failed 55/57; approved serialized retry failed 56/57 on owned launcher stop. Actual product QA paused for component repair; see [launcher defect](launcher-defect.md) and [outcome](outcome.md). No real focus/browser/service proof claimed.

- [ ] For every behavior change show red → green → refactor evidence. Run native tests/build and affected script/service tests; run Node >=24 service tests/typecheck/build if changed. Keep exact commands/results in outcome.md.
- [ ] Start a real isolated service with temporary ROOK_HOME and a free nonproduction port; never seed/use normal ~/.rook or port 7665. Run the actual helper, not just a fake HTTP client.
- [ ] Automate foreground changes among Finder, Notes, and another eligible app. Verify actual native focus, real API mac IDs/metadata, and existing web-client list/detail through semantic locators. Restore prior focus where practical; do not mutate user documents.
- [ ] Verify current-only refresh, expiry with shortened isolated TTL/GC, helper/service stop/restart, outage recovery without stale replay, and owned stop isolation. Test lock/wake via injected lifecycle tests plus real OS signals when safely automatable; state any unverified OS behavior honestly, never require disruptive lock/sleep or human QA as a hidden gate.
- [ ] Stop owned helper/service and retain privacy-safe evidence paths. No human walkthrough is required.

### 5. Capabilities handoff findings

- [ ] Write `TASKS/WIP/mac-observer/capabilities-findings.md` even if it says no additional useful findings. Capture relevant bundle URL/ID behavior, nested-app ownership, configuration/transport seams, permission observations, test fixture/QA helpers, and any source-path/scan concerns useful to mac-capabilities; distinguish evidence from speculation.
- [ ] Do not implement capability discovery while collecting findings; keep the observer commit independently useful.

### 6. Completion and serial handoff

- [ ] Sync current main, resolve conflicts, and repeat relevant validation in the task worktree.
- [ ] Commit awareness implementation and evidence separately from capability work; record commit SHA, TDD evidence, product QA, reproducible commands, and caveats in outcome.md.
- [ ] Record outcome/evidence and task state visibly in main through the agreed bookkeeping handoff; keep implementation writes inside the worktree. Parent may copy/checkpoint task bookkeeping; do not race writes to the same files.
- [ ] Merge locally when ready; no remote push/publication. Archive card/planning/outcome/findings together under `TASKS/COMPLETE/mac-observer/` and fix moved links. Keep `TASKS/WIP/mac-capabilities/` intact.
- [ ] Clean up the owned worktree/branch only after clean-state, merged-ancestry, and process-ownership verification.
- [ ] **Remind the orchestrator to kick off mac-capabilities as soon as this observer task is done.** Report the integrated awareness SHA and exact findings path (normally `TASKS/COMPLETE/mac-observer/capabilities-findings.md`). Orchestrator must verify clean committed main, provision `.worktrees/mac-capabilities` from that integrated main, and launch the next task without waiting for human QA/approval.

## Dispatch gate resolution

User explicitly authorized separately committing the pre-existing backlog edits; commit `81856b4` preserves them. Main is clean before task provisioning. Record actual base SHA/run identities on the dispatch board after successful launch. Runtime and launcher are distinct serial ownership seams; integration/QA combines their committed handoffs without taking over component implementation. Parent owns main merge/archive and successor provisioning.
