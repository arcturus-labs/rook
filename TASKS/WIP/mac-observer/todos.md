# Task execution: Mac observer — application awareness and presence

Official task: [mac-observer](../../KANBAN/mac-observer.md)
Planning directory: `TASKS/WIP/mac-observer/`
Worker/session: serial native-runtime → owned-launcher → integration/QA → read-only review; see [dispatch board](dispatch.md)
Worktrees: `.worktrees/mac-observer-runtime`, `.worktrees/mac-observer-lifecycle`, `.worktrees/mac-observer` (orchestrator-provisioned)
Branches: `mac-observer-runtime`, `mac-observer-lifecycle`, `mac-observer`
Provisioned base: `567652c` (dispatch board); integration validation base: `429cb73`; first blocked checkpoint: `8912566`.

Brainstorming is complete. The user authorized autonomous TDD implementation, automated product QA, local integration, then immediate serial dispatch of mac-capabilities. No human walkthrough/QA gate. Update checkboxes with actual evidence, not intentions. Preserve prior brainstorm history; the final agreements and this checklist override earlier proposals.

## Evidence audit — 2026-10-16 integration checkpoint

Checked native boxes below mean implemented/component-tested, **not real-product acceptance**. Red-stage chronology is component-owner evidence in [runtime-handoff.md](runtime-handoff.md); integration independently reran the 10 native tests/release build/HTTP smoke ([launcher-defect.md](launcher-defect.md)). Configuration evidence also includes [lifecycle-handoff.md](lifecycle-handoff.md) and the independently passing configuration test in the serialized service run. Launcher section 3 now includes its owner's repair/audit at `2114fb4`: focused 4/4, default and serial full suites 59/59, static checks and actual isolated helper stop passed. Parent integrated the repair and reconciled both owners' checklist copies; independent integration rerun and product QA remain required.

This run ended at a blocker; the task is not complete. Update this checklist as each item completes, with evidence in the same work interval; do not defer updates to a final audit. Keep incomplete parent items open and record completed substeps where appropriate. Send meaningful checklist/progress checkpoints so the parent can promptly mirror progress into main-visible todos. Audit every owned box against evidence before each final handoff as an additional check, including the successor task. Do not check mixed requirements merely because their implementation or one substep exists.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator inspected current lifecycle/configuration/client and Old Rook identity/filtering for reference, without copying its implementation.
- [x] Create TASKS/WIP/mac-observer/brainstorm.md and TASKS/WIP/mac-observer/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User concluded planning and authorized serial execution.
- [x] Review all TASKS/WIP/mac-observer documents (worker), plus mac-capabilities plan for handoff context only. ~ Integration read all current WIP documents and successor checklist.
- [x] Before worker launch: verify clean, committed main; create matching branch/worktree; verify planning documents in it; launch worker there (orchestrator). ~ Completed per [dispatch.md](dispatch.md): clean committed main/base `567652c`, matching pre-provisioned trees/plans and recorded native/launcher workflow launches. This is recorded orchestration evidence, not a new main inspection.
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or implement from main (worker). ~ Integration confirmed clean mac-observer at 429cb73 in assigned worktree.
- [x] Confirm agreed scope is manageable; escalate only genuine product/security blockers, resolve reversible implementation details directly. ~ Integration retained QA/docs-only scope and escalated observed infrastructure/launcher failures through supervisor; no component repair or capability scope taken over.

### 1. TDD: foreground identity and eligibility

- [x] Add failing tests around a platform-independent observation policy before implementing it: `mac:<CFBundleIdentifier>`, display-name metadata, missing bundle ID, repeated focus, excluded app, and browser/native coexistence. ~ [runtime-handoff.md](runtime-handoff.md), Red → green; `ObservationTests.swift` identity/eligibility, startup/focus and bounds tests; integration 10-test green.
- [x] Implement a small per-user Swift background helper under `observers/mac/`, using NSWorkspace activation notifications/current foreground query; no native client, menu-bar UI, launch-at-login, or Accessibility permission. ~ `MacPlatform.swift` queries NSWorkspace.frontmostApplication and activation notifications; runtime handoff and independently passing release build/HTTP smoke. No real switch proof yet.
- [x] Keep scope app-level: no window titles, document paths/content, screenshots, Accessibility tree, historical membership, or richer contexts. Use the existing web client unchanged. ~ `ApplicationSnapshot` carries ID/display name/regular policy only; `MacWorkspaceSource` uses no AX/window/document APIs. Existing client unchanged in component handoffs; real client QA pending.
- [x] Filter regular user-facing applications, login/lock/system surfaces, and internal Rook identities; excluded foreground must not keep refreshing the last eligible app. Do not copy Old Rook's debounce/dwell, title polling, execution bridge, or public logging of sensitive context. ~ `ObservationPolicy` regular/system/internal namespace filters; `startupFocusRefreshAndExcludedForeground` and `internalRookNamespacesDoNotExcludeUnrelatedApps` pass. Finite exclusions, not an exhaustive OS guarantee.
- [x] Test native adapter seams with fakes; use NSWorkspace APIs rather than shell process-name guessing. Target this Mac first and document actual tested platform/toolchain support without unnecessary architecture restrictions. ~ `PlatformTests.swift` notification/session seams pass; runtime handoff records this Mac/toolchain only and package deployment floor is not wider verification.

### 2. TDD: reporting, refresh, and lifecycle

- [x] First write failing transport/clock/lifecycle tests for immediate eligible activation, startup observation, current-focused-only periodic refresh, rapid switches, outage/drop, quit, wake, lock, and unlock. Prove stale async work cannot invent or refresh a formerly focused app. ~ Runtime handoff red/green chronology; `lifecycleAndStaleCompletions`, `outageRecoveryResamplesAndStopDiscardsWork`, notification and transport tests pass independently. Lock/sleep are injected, not actual OS QA.
- [x] POST ordinary `{environment_id, metadata}` to the configured loopback `/rook/environments/activate`; capabilities are not required and are not discovered in this task. ~ `Activation` CodingKeys, transport tests and actual executable HTTP fixture smoke pass; no capabilities key/discovery. Real Rook service remains untested.
- [x] Use the shared configuration precedence for ROOK_HOME/ROOK_PORT/LOG_LEVEL rather than a conflicting Swift YAML/env parser. Observer period uses `OBSERVER_REACTIVATE_PERIOD_SECONDS`, default 60 seconds; validate positive bounded seconds and share lifecycle names/semantics with Chrome, without copying Chrome's alarm-only 30-second minimum. Choose/document the smallest safe settings-resolution boundary and test it. ~ Lifecycle handoff approved shared resolver; serialized service configuration test passes independently (precedence/bounds/observer-only validation), native `resolvedConfigurationValidation` passes. Launcher lifecycle acceptance remains open.
- [ ] Honor startup/wake re-observation, no reporting while locked/asleep, service-owned TTL/GC expiry, and no deactivation, retained presence sets, retry queue, or actions. Failed reports are dropped; the next current observation can recover.
  - [x] Native startup/wake/lock/sleep/current-only/drop/stale-completion implementation and injected tests: runtime handoff and independent native green.
  - [ ] Actual isolated-service TTL/GC, restart/outage and foreground behavior: pending integrated QA after launcher repair; real OS lock/sleep unverified.
- [x] Keep useful content-free native diagnostics and bounded requests. Do not log metadata, private paths/content, or raw parser/HTTP failure payloads. ~ Runtime transport tests/HTTP smoke verify bounded requests/responses, redirect refusal and fixed diagnostics; runtime handoff records 4 KiB request/64 KiB response/5 s deadline. Launcher log shutdown repair is component-tested; independent integrated rerun pending.

### 3. TDD: script-managed lifecycle

- [x] Add failing tests for explicit observer start/status/stop, idempotence, stale ownership, wrong checkout/home, and isolated configurations before implementing scripts. ~ Lifecycle handoff records initial reds and deterministic slow-log stop regression red; repair `4cca4f9` passes focused 4/4 and full default/serial 59/59.
- [x] Add a thin root `.sh` command and supporting code under `scripts/lib/` if needed; update `scripts/README.md`. Start/stop only the selected owned helper, never kill processes merely by name/port; avoid changing production service startup semantics incidentally. ~ `af74221` launcher, `4cca4f9` bounded batched log writes; ownership UUID/path/start-time/isolation tests pass. Real-product QA still pending.
- [x] Test build/bootstrap and configuration propagation; do not require a human permission grant for foreground identity. ~ Actual isolated helper build/start/stop passed; `0bf9bdb` tests missing-dependency bootstrap with real entry shell and npm/tsx shims, plus environment propagation; no permission bypass.
- [ ] Update `observers/mac/` setup/build/test instructions plus terse PRODUCT/ and ARCHITECTURE/ documentation. Clearly label capabilities as the next task, not already implemented.

### 4. Automated validation and independent real-product QA

Integration checkpoint: native 10 tests/release/HTTP smoke, client ci/typecheck/build, service typecheck/build passed. Default service suite failed 55/57; approved serialized retry failed 56/57 on owned launcher stop. Component repair now integrated; independent full-suite rerun and actual product QA pending; see [launcher defect](launcher-defect.md) and [outcome](outcome.md). No real focus/browser/service proof claimed.

- [ ] For every behavior change show red → green → refactor evidence. Run native tests/build and affected script/service tests; run Node >=24 service tests/typecheck/build if changed. Keep exact commands/results in outcome.md.
  - [x] Integration ran `swift test --package-path observers/mac`, release build and `python3 observers/mac/Tests/runtime-smoke.py`: 10 tests/two fixture scenarios pass.
  - [x] Integration ran service `npm ci`, independent `npm run typecheck && npm run build`: pass; client `npm ci`, typecheck/build and Chromium installation: pass.
  - [x] Recorded both full service attempts and exact failure evidence in [launcher-defect.md](launcher-defect.md), including 55/57 default and 56/57 serialized results.
  - [ ] Full affected service/launcher test suite green after owner repair; default `npm test` has not passed in integration.
- [ ] Start a real isolated service with temporary ROOK_HOME and a free nonproduction port; never seed/use normal ~/.rook or port 7665. Run the actual helper, not just a fake HTTP client.
- [ ] Automate foreground changes among Finder, Notes, and another eligible app. Verify actual native focus, real API mac IDs/metadata, and existing web-client list/detail through semantic locators. Restore prior focus where practical; do not mutate user documents.
- [ ] Verify current-only refresh, expiry with shortened isolated TTL/GC, helper/service stop/restart, outage recovery without stale replay, and owned stop isolation. Test lock/wake via injected lifecycle tests plus real OS signals when safely automatable; state any unverified OS behavior honestly, never require disruptive lock/sleep or human QA as a hidden gate.
- [ ] Stop owned helper/service and retain privacy-safe evidence paths. No human walkthrough is required.
  - [x] Failed test checkpoint inspected for owned processes; ambiguous PIDs not signaled, later absent; no matching helper/runner argv/records found. Privacy-safe evidence retained in launcher-defect.md.
  - [ ] Actual product QA helper/service cleanup: not applicable yet; no product QA resources started, must verify after future QA.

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
