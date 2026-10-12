# Task execution: Environment lifecycle — 1

Official task: [environment-lifecycle-1.md](../../KANBAN/environment-lifecycle-1.md)
Planning directory: `TASKS/WIP/environment-lifecycle-1/`
Worker/session: sequential component workers, then integration and fresh review; run IDs recorded in main dispatch record.
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/environment-lifecycle-1` (orchestrator-provisioned)
Branch: `environment-lifecycle-1`
Base commit: committed main at provisioning; exact SHA recorded in `dispatch.md`.

Approved design: [brainstorm.md](brainstorm.md), including final readiness notes. No compatibility layers, cache, deactivation, historical replay, or forced long-session compaction QA. No merge/archive until the user reviews all Rook instructions/prompts.

## Ownership and delivery topology

Multi-seam task: service lifecycle, Chrome observation, and shared plugin guidance have independently testable boundaries. Run component writers sequentially in the same pre-provisioned task worktree, never concurrently. This avoids integration churn from overlapping configuration/tests while keeping exclusive component ownership. Each stage commits its bounded changes before handoff. A separate integration-only owner handles cross-component tests/docs/QA, not wholesale reimplementation. All children are fresh-context GPT 6 Astra low. No child delegation.

| Stage | Exclusive implementation scope | Gate and durable handoff |
| --- | --- | --- |
| service | `service/` except unrelated seed instruction changes | service tests/typecheck/build; commit + report |
| observer | `observers/chrome/` | observer tests/typecheck/build and feasible browser checks; commit + report |
| plugins | `plugins/` | plugin tests/typecheck, exact prompt text review packet; commit + report |
| integration | `client/tests/`, `scripts/`, PRODUCT/, ARCHITECTURE/, AGENTS.md, component READMEs, task evidence; narrowly necessary integration fixes elsewhere | all affected suites + isolated running-product QA + docs consistency; commit + report |
| review | read-only exact integrated diff | concrete findings with paths/evidence; parent disposition |

Each writer may update its own checklist/evidence in this worktree while it is sole owner. Main checkout bookkeeping belongs to the parent. Do not merge into main, push, archive, remove worktrees, reset the user's database, or alter the live production service. Database reset is authorized if later needed; isolated development does not require doing it now.

## Required development method — TDD

For every behavioral slice, use **red → green → refactor**, not implementation followed by tests:

1. Add or update one focused test expressing the selected new behavior. Run it against the old implementation and record the expected failure. For removed behavior, replace obsolete tests with assertions of the new contract (for example, the removed route returns 404); do not merely delete coverage.
2. Implement the smallest change that makes that test pass. Record the focused green run.
3. Refactor while keeping the test green, then run relevant regression checks.
4. Repeat for the next slice. Avoid writing an entire component before its first red run.

Each component handoff must include test names, commands, the observed red failure, green result, and refactoring/regression evidence. Never fabricate a red run. If infrastructure prevents observing red, report it before continuing that slice. Pure documentation and prompt prose use review rather than artificial failing tests; prompt assembly/loading/persistence contracts still require TDD. Independent running-product QA complements TDD and does not replace it.

Apply this to:
- Service: successful timestamp/session accounting and failures; GC expiry/retention; empty restart presence; removed endpoint; settings creation/validation; diagnostics.
- Observer: independent hierarchy reporting; leaf/ancestor decisions; current-focus alarm refresh; in-flight completion; absence of history replay/cache/deactivation; settings validation.
- Plugin: shared instruction loading and persistent prompt contribution, preservation of other sections, no duplication. No forced compaction-session test.
- Integration fixes: reproduce each integration regression with a failing check before fixing it. Preserve meaningful coverage when rewriting deactivation-dependent fixtures.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Parent and independent planning reviewer inspected relevant code/docs; each component worker rereads its scope.
- [x] Create TASKS/WIP/environment-lifecycle-1/brainstorm.md and TASKS/WIP/environment-lifecycle-1/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User authorized implementation after answering independent review.
- [ ] Review all TASKS/WIP/environment-lifecycle-1/ documents (each worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create worktrees or work from main (each worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### 1. Service lifecycle and persistence

- [x] For each slice below, capture a focused RED run before implementation, then GREEN and refactor/regression evidence in the handoff.

- [x] Extend environment row with `last_activation_requested_at` and `activation_session_count`; no backfill/legacy behavior. Provide explicit reset guidance instead of silently destroying existing databases on startup.
- [x] Keep `Set<string>` in memory, empty at startup; record successful activation metadata via repositories only after materialization succeeds, with timestamp/counter updated atomically. Increment only when absent from the actual active set. Preserve existing partial-artifact-save failure behavior.
- [x] Implement repository-backed GC lookup of active IDs' persisted timestamps; remove IDs only when elapsed time exceeds TTL. Batch queries allowed. No duplicated in-memory timestamps, per-environment timers, or lazy deadline removal.
- [x] Add configurable periodic GC lifecycle with clean shutdown; delete the deactivate route and service method.
- [x] Add TTL 600 seconds and GC-run period 60 seconds with positive-whole-second validation and names/descriptions from brainstorm. Reject invalid service values; keep env > .env > YAML > defaults precedence.
- [x] Create missing `config/settings.yml` with all commented defaults on configuration read/home setup; preserve existing files exactly. Test repeated/concurrent creation and isolated homes. Avoid importing config in tests against the user's real home.
- [x] Add lifecycle environment-ID logs, distinguishing refresh/session start and GC expiry; preserve private-content redaction. Chrome normalized ID example excludes query/fragment/userinfo. For arbitrary API IDs keep credential/query logging protection without widening discovery scope; document any diagnostic sanitization.
- [x] Tests: first activation, refresh, GC-before/after reactivation, restart, saved detail/files, exact TTL boundary, failures (materialization/final metadata persistence), removed route, config creation/validation, privacy logs, timer teardown.
- [x] Run service `npm ci`, `npm test`, `npm run typecheck`, `npm run build`; commit scoped handoff.

Service evidence: [service-evidence.md](service-evidence.md). User prompt review and integration remain outstanding.

### 2. Chrome activation-only observer

- [x] For each slice below, capture a focused RED run before implementation, then GREEN and refactor/regression evidence in the handoff.

- [x] Remove retained memberships/reference counts, all deactivation/reconciliation, dwell/attention settings, discovery cache/cache settings, and historical retry behavior.
- [x] On new focused eligible URL, independently probe-and-report each normalized hierarchy level concurrently. One report per level after its probe finishes; leaf always reports, ancestors only with discovered artifacts. Existing llms.txt formats/normalization/security/page eligibility stay unchanged.
- [x] Let started observations finish across focus changes. Start new focus observation independently; no serialized whole-probe queue, cancellation, or stale-generation guards.
- [x] Add current-focus reactivation using wake-capable Chrome alarms at `OBSERVER_REACTIVATE_PERIOD_SECONDS: 60`; enforce supported alarm minimum and positive integer values. Re-query actual focused window/tab on each wake/startup; no replay of old/open tabs.
- [x] Keep extension-local options with namespaced settings and descriptive labels; preserve service `ROOK_PORT`/`LOG_LEVEL`. No old-setting compatibility aliases.
- [x] Tests: independent slow/failing ancestors, leaf miss/error, focused tab/window transitions, navigation eligibility, late completed observations, repeated wake/startup and suspension/alarm recovery, no history/cache/deactivation paths.
- [x] Update observer product QA to the expiry-based service contract; run applicable unit/type/build/browser checks and commit scoped handoff.

Observer evidence: [observer-evidence.md](observer-evidence.md). Review fixes applied:
P0 settings-key listener (`storageKeys`/`isSettingsChange`), P1 exact-origin
semantics + deterministic `report.test.ts` (7 tests), P2 probe-signature hygiene
and raw-value options comment. Observer suite 25/25 incl. real-service e2e.

### 3. Shared plugin guidance

- [x] For instruction assembly/loading behavior, capture RED before implementation, then GREEN and refactor/regression evidence; review prose separately.

- [x] Read installed Pi docs/examples before changing Pi integration. Introduce one shared persistent instruction source and integrate it into Pi without implementing placeholder hosts.
- [x] Explain compaction retention of relevant environment IDs/task relevance/skill-capability references/reminders, plus recovery via known-ID detail even after expiry. Reads/conversation do not refresh presence.
- [x] Keep authorization boundaries, supplied base URL, other system-prompt sections, and shared skill consistent; avoid duplicate instructions.
- [x] Test actual supplied persistent prompt contribution and shared source loading. Do not force a long-session compaction experiment; user explicitly declined it.
- [x] Produce `TASKS/WIP/environment-lifecycle-1/agent-instructions-review.md` with every Rook-supplied instruction/prompt, clearly separating persistent/system contribution, shared skill, and normal-message/example content (inventory seed examples even if unchanged). User approval remains unchecked.
- [x] Run plugin tests/typecheck and commit scoped handoff.

Plugin evidence: shared source `plugins/rook-instructions.md`; Pi loads it verbatim into
`sections.rook` via `rookInstructions()` (`plugins/pi/index.ts`); review packet
`agent-instructions-review.md` (machine-checked verbatim: shared source + SKILL.md).
Prompt-review Stop-1 rework: `plugins/environment-lifecycle.md` deleted, replaced by
`plugins/rook-instructions.md` (what-Rook-is intro per vocabulary, compaction retention
+ skill/capability-paths bullet, known-ID recovery; no Why-this-exists, no Presence
boundaries, no self filename mention); `PRODUCT/overview.md` added with the same intro;
User-approved edit: environment definition added to intro (web/native/mobile/location/event),
mirrored in overview + vocabulary with new environment-aware/capable terms; compaction
bullets reworked to IDs (still useful) + task relevance + description (linked) + paths;
Pi integration/tests/README/review packet/agent-plugins.md updated; RED (new test vs old
impl/file) then GREEN recorded.
RED: existing prompt-shape assertion failed after guidance was added to the section
(expected — section content changed); GREEN after test updated to assert verbatim
shared-source markers, preservation of other sections, and no duplication (1/1).
Typecheck `tsc -p plugins/pi/tsconfig.json` passed; `dev/fixture-site` server test 1/1.
No heartbeat/read reactivation, no placeholder hosts, no seed changes.
User prompt review and integration remain outstanding.

### 4. Integration, docs, and product evidence

- [x] Reproduce integration defects with failing checks before fixing; verify component red/green evidence, not just final suite results.

- [x] Reconcile affected client tests, scripts/seed/QA and lifecycle fixtures to remove deactivation dependencies; no replacement administrative endpoint.
- [x] Add `PRODUCT/environments.md`; add “materialization” to PRODUCT vocabulary: producing agent-readable files from saved artifacts, not changing active presence.
- [x] Update PRODUCT/ARCHITECTURE/ indexes/component docs and operational AGENTS/READMEs/script docs for implemented observation, discovery, persistence/GC, settings, API deletion, logging ID exception, and shared instructions. No durable links into TASKS.
- [x] Run all affected service/observer/plugin/client checks and isolated Playwright QA. Diagnose failures rather than weaken assertions. Record unavailable checks honestly.
- [x] Independently exercise isolated real service + observer/fixture where feasible: focus activation, periodic refresh, stop attention/reporting, GC expiry, inactive detail/files, reactivation session count, restart with no historical replay; inspect SQLite/logs. Keep normal home/7665 untouched.
- [x] Capture component commit SHAs, command results, product evidence, residual limitations, and reset/extension reload instructions in task evidence. No guided walkthrough required; the prompt review is mandatory.
- [x] Commit integration-only handoff and run fresh read-only review; parent dispositions/fixes and affected revalidation follow.

Integration evidence: [integration-evidence.md](integration-evidence.md).
Client fixtures use restart-based expiry coverage (no deactivation endpoint).
`scripts/qa.sh` 12/12 after fixing missing `run`/`seed` helpers (RED: `run is not
defined`). Isolated product QA on ports 17891/17892 covered activation, restart
emptiness, GC expiry with surviving detail/files, session-count increment, ID logs,
and settings creation. All QA homes removed; production untouched. User prompt
review remains parent-owned and pending.

### 5. User gate and completion

- [ ] Present full agent-instructions review packet to user, incorporate requested improvements, and obtain approval. DO NOT mark complete or merge before this gate.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready and approved gates pass; no remote push.
- [ ] Archive completed task and clean up worktree only after durable evidence and no active writers.

## Blockers

None at dispatch. Escalate substantive new product decisions or infrastructure failures; do not silently change execution mode or broaden scope.
