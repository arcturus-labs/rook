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
- [x] Review all TASKS/WIP/mac-observer documents (worker), plus mac-capabilities plan for handoff context only. ~ Launcher worker read brainstorm/todos/dispatch/runtime handoff and capability todos before implementation; repair handoff and integration defect reviewed on follow-up.
- [ ] Before worker launch: verify clean, committed main; create matching branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or implement from main (worker). ~ Launcher verified clean mac-observer-lifecycle at d827920, then 8750fa4 and 9b0f8e8 on follow-ups; no main/integration writes or worktree creation.
- [x] Confirm agreed scope is manageable; escalate only genuine product/security blockers, resolve reversible implementation details directly. ~ Launcher kept native/capability/product QA out of scope; supervisor approved additive observer settings key/resolver before implementation.

### 1. TDD: foreground identity and eligibility

- [ ] Add failing tests around a platform-independent observation policy before implementing it: `mac:<CFBundleIdentifier>`, display-name metadata, missing bundle ID, repeated focus, excluded app, and browser/native coexistence.
- [ ] Implement a small per-user Swift background helper under `observers/mac/`, using NSWorkspace activation notifications/current foreground query; no native client, menu-bar UI, launch-at-login, or Accessibility permission.
- [ ] Keep scope app-level: no window titles, document paths/content, screenshots, Accessibility tree, historical membership, or richer contexts. Use the existing web client unchanged.
- [ ] Filter regular user-facing applications, login/lock/system surfaces, and internal Rook identities; excluded foreground must not keep refreshing the last eligible app. Do not copy Old Rook's debounce/dwell, title polling, execution bridge, or public logging of sensitive context.
- [ ] Test native adapter seams with fakes; use NSWorkspace APIs rather than shell process-name guessing. Target this Mac first and document actual tested platform/toolchain support without unnecessary architecture restrictions.

### 2. TDD: reporting, refresh, and lifecycle

- [ ] First write failing transport/clock/lifecycle tests for immediate eligible activation, startup observation, current-focused-only periodic refresh, rapid switches, outage/drop, quit, wake, lock, and unlock. Prove stale async work cannot invent or refresh a formerly focused app.
- [ ] POST ordinary `{environment_id, metadata}` to the configured loopback `/rook/environments/activate`; capabilities are not required and are not discovered in this task.
- [x] Use the shared configuration precedence for ROOK_HOME/ROOK_PORT/LOG_LEVEL rather than a conflicting Swift YAML/env parser. Observer period uses `OBSERVER_REACTIVATE_PERIOD_SECONDS`, default 60 seconds; validate positive bounded seconds and share lifecycle names/semantics with Chrome, without copying Chrome's alarm-only 30-second minimum. Choose/document the smallest safe settings-resolution boundary and test it. ~ service/config.ts observerConfiguration reuses one shared settings snapshot; precedence/bounds/unknown-key/service-regression tests pass. Runtime receives resolved env only; scripts/README.md documents 1–2147483 seconds.
- [ ] Honor startup/wake re-observation, no reporting while locked/asleep, service-owned TTL/GC expiry, and no deactivation, retained presence sets, retry queue, or actions. Failed reports are dropped; the next current observation can recover.
- [ ] Keep useful content-free native diagnostics and bounded requests. Do not log metadata, private paths/content, or raw parser/HTTP failure payloads.

### 3. TDD: script-managed lifecycle

- [x] Add failing tests for explicit observer start/status/stop, idempotence, stale ownership, wrong checkout/home, and isolated configurations before implementing scripts. ~ Initial missing-export/launcher reds documented in lifecycle-handoff.md; owned lifecycle test covers all listed cases. Slow-log stop regression red reproduced timeout; fix 4cca4f9 now passes alongside all four focused tests.
- [x] Add a thin root `.sh` command and supporting code under `scripts/lib/` if needed; update `scripts/README.md`. Start/stop only the selected owned helper, never kill processes merely by name/port; avoid changing production service startup semantics incidentally. ~ af74221 adds scripts/mac-observer.sh and lib ownership/supervisor helpers; 4cca4f9 repairs shutdown log starvation. UUID/path/start-time checks and wrong-config/home/checkout/orphan tests pass; no name/port kills or service-launcher changes.
- [x] Test build/bootstrap and configuration propagation; do not require a human permission grant for foreground identity. ~ Actual Swift release build/start/stop and env propagation fixture pass without permission interaction. Added missing-dependency bootstrap characterization: copied real shell plus isolated npm/tsx shims prove npm ci runs in selected checkout once, then dispatches from any cwd. No permission grant required or bypassed.
- [ ] Update `observers/mac/` setup/build/test instructions plus terse PRODUCT/ and ARCHITECTURE/ documentation. Clearly label capabilities as the next task, not already implemented.

### 4. Automated validation and independent real-product QA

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


## Launcher checklist audit (component worktree)

Continuous-update rule: for any further authorized launcher work, update the corresponding checkbox and concise evidence in the same work interval as completion; keep failed/incomplete/mixed-owner requirements open. Send meaningful progress/checklist checkpoints so the parent can promptly mirror this copy into main-visible todos. Final checklist audit is an additional gate, not a replacement for those updates. This clarification adds no new implementation work or completed requirements: current state remains 9 checked / 24 open.

This audit is authorized only in the lifecycle worktree. Original launcher dispatch explicitly prohibited shared checklist edits and assigned shared progress to the parent; the component supplied committed evidence but therefore left this checklist unchanged. Parent reconciliation did not occur. This explains the missing checkmarks, not completion of the overall task. The parent now explicitly authorized this copy's launcher audit and owns reconciling it into the shared integration/main checklist.

Completed launcher-owned items above: worker document review, assigned-worktree verification, scope/decision handling; §2 shared configuration item; §3 failing lifecycle tests, owned launcher/scripts index, build/bootstrap/config propagation. **Stop is checked only after fix 4cca4f9 and passing focused/default/serialized validation**, not on the original failing integration result. Latest evidence: lifecycle-handoff.md, checklist audit section; focused 4/4, default 59/59, serialized 59/59, typecheck/build passed.

Remaining items (left open deliberately):

- Dispatch prerequisite “verify clean committed main/provision/launch”: parent-owned; launcher verified only its assigned worktree, not main provisioning history.
- All §1 native implementation/policy tests and §2 native reporting/lifecycle/diagnostics items other than shared configuration: native-owner evidence exists in runtime-handoff.md, but checking those is outside this launcher audit. Launcher fixed-category retained logging is implemented/tested; request bounds and OS lifecycle remain native/integration review responsibilities.
- §3 documentation aggregate: scripts/README.md is complete for this seam, runtime README belongs to native owner, and PRODUCT/ARCHITECTURE updates remain parent/integration-owned. Do not check the aggregate until those updates are verified.
- §4 red/green/tests/outcome aggregate: component red/green, native tests/build and service/script checks are recorded in lifecycle-handoff.md; task-wide outcome.md and integration acceptance remain parent-owned and incomplete here.
- §4 isolated real service/client/focus/TTL/outage/lock-wake/product checks: parent/integration-owned, not performed by launcher. Actual isolated helper lifecycle and owned stop isolation pass; they do not establish service/client/focus QA. Thus the mixed stop/retained-evidence item remains open for integration resources, although all launcher-owned helpers were stopped and evidence paths retained.
- §5 capabilities-findings and no-capability-scope aggregate: launcher implemented no discovery and supplied useful config/ownership/log findings in lifecycle-handoff.md; parent must assemble task-wide capabilities-findings.md and verify all components stayed in scope.
- §6 main synchronization/integration, task-wide outcome/SHA/product QA, main bookkeeping, merge/archive/cleanup and integrated-awareness successor handoff: parent-owned. Launcher implementation, shutdown fix and handoffs are committed; this worktree must not be deleted or merged by the component. Reminder delivered: dispatch mac-capabilities immediately after accepted awareness integration; integrated SHA/final findings path are not yet known here.

No launcher-only implementation/test item remains incomplete after the repair and bootstrap coverage. Remaining acceptance blockers are independent review, integration rerun/product QA, shared durable documentation/outcome/findings reconciliation, and parent integration/bookkeeping. The separate historical esbuild/SIGKILL incident is not attributed to this repair. Other-owner boxes remain open even when their component handoffs contain evidence, to avoid impersonating their acceptance review.

## Accepted P2 follow-up: native failed diagnostic retention

New accepted review finding (after the audit above): supervisor allowlist uses `failure`, but native ReportOutcome emits `failed`. Scope: diagnostic retention only; preserve all existing checkmarks, ownership and bounds. Initial branch clean at 2114fb4; native source/reviewer artifact read; no main/integration edits or process access.

- [x] Add a failing launcher assertion that native-shaped `activation/failed` survives retention while extra/private fields are discarded. ~ Existing lifecycle fixture now emits native failed records with private extra fields; targeted test fails exactly “native activation/failed diagnostic must survive managed retention” before production edit, /tmp/rook-lifecycle-p2-red.log.
- [x] Accept the actual native `failed` outcome; pass focused lifecycle tests without changing native/ownership/bounds semantics. ~ One-word allowlist correction; focused 4/4 pass including native failed retention, exact three-field reconstruction/private-marker exclusion and existing bounds/isolation/shutdown, /tmp/rook-lifecycle-p2-focused-green.log.
- [x] Run service npm test/typecheck/build and commit fix/tests/handoff with precise evidence. ~ npm test 59/59, service/scripts typecheck and service build pass (/tmp/rook-lifecycle-p2-full.log, /tmp/rook-lifecycle-p2-static.log); regression, one-word fix, todos and handoff committed together. Parent outage-log verification/re-review remains open below.
- [ ] Parent: integrate repair, verify actual managed outage log, obtain fresh targeted reviewer recheck (not component-owned).
