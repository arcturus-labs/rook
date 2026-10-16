# Mac observer owned-launcher handoff

## Revision and scope

- Implementation SHA: **`af7422134872533bfe29b60b4e939c2c747dc3d2`**.
- Assigned branch/worktree: `mac-observer-lifecycle`, `.worktrees/mac-observer-lifecycle`.
- Verified initial clean revision: `d82792015842fdf5a6efa96b328109e8523f7332` (native handoff included).
- This handoff is a subsequent documentation commit; integrate branch tip to retain both commits.
- Only approved lifecycle/configuration section 3 implemented. No native source, client, capabilities, product/architecture, shared task-card/checklist, production data, main checkout, service launcher behavior, worktree creation, merge or remote publication edits.
- Parent explicitly approved additive shared settings support: recognize `OBSERVER_REACTIVATE_PERIOD_SECONDS`, expose `observerConfiguration()`, validate observer period only for observer startup. Invalid observer-only settings do not prevent service startup. Unknown other keys remain errors.

## Changed files

- `scripts/mac-observer.sh`: executable bootstrap/entry point.
- `scripts/lib/mac-observer.ts`: build/start/status/stop orchestration.
- `scripts/lib/mac-observer-state.ts`: canonical ownership, process inspection, shutdown.
- `scripts/lib/mac-observer-runner.ts`: detached Swift supervisor and bounded safe log handling.
- `scripts/README.md`: command index, configuration, lifecycle, limitations.
- `service/config.ts`: reuse one settings-resolution snapshot; observer-specific resolver and commented default.
- `service/tests/mac-observer-script.test.ts`: precedence/validation/service regression and owned-lifecycle fixture tests.
- `TASKS/WIP/2026-10-16-mac-observer/lifecycle-handoff.md`: this handoff.

## Reproduce

From checkout root (Node >=24, npm, macOS GUI user and Swift required):

```sh
(cd service && npm ci)
export ROOK_HOME="$(mktemp -d /tmp/rook-mac-demo.XXXXXX)"
# Select a free nonproduction port. This example creates no service listener.
export ROOK_PORT="$(node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
export LOG_LEVEL=debug OBSERVER_REACTIVATE_PERIOD_SECONDS=2
scripts/mac-observer.sh build
scripts/mac-observer.sh start
scripts/mac-observer.sh status
scripts/mac-observer.sh start  # idempotent
scripts/mac-observer.sh stop
scripts/mac-observer.sh status

(cd service && node_modules/.bin/tsx --test tests/mac-observer-script.test.ts)
(cd service && npm test && npm run typecheck && npm run build)
swift test --package-path observers/mac
swift build --package-path observers/mac -c release
python3 observers/mac/Tests/runtime-smoke.py
```

For real product integration, separately start the isolated service with the **same** home/port using `scripts/run.sh`; parent owns that QA. Never seed production or port 7665. The helper can start while the service is down and never claims/kills a listener.

## Red / green evidence

Tests were added before launcher/config implementation:

1. `/tmp/rook-lifecycle-red.log`: new test fails importing missing `observerConfiguration`.
2. After shared resolver implementation, `/tmp/rook-lifecycle-red-launcher.log`: configuration test passes; lifecycle test fails `scripts/mac-observer.sh ENOENT`.
3. `/tmp/rook-lifecycle-green-first.log`, `/tmp/rook-lifecycle-green-expanded.log`, `/tmp/rook-lifecycle-green-regression.log`: both tests pass after implementation/refinements. Initial fixture assertion was corrected to expect canonical `/private/var/...` rather than its `/var/...` alias.
4. Real helper smoke exposed a genuine macOS exit race: ps can report `(node)` after argv disappears but before the observed zombie state. `/tmp/rook-lifecycle-real-debug.log` records the refused stop. Fixed by verifying identities **before** signaling and then only waiting for process/start-time disappearance, never re-signaling or requiring argv during teardown. `/tmp/rook-lifecycle-real.log` shows actual release build/start/status/idempotence/stop/status all passing. A fixture-only attempt to reproduce that exact kernel exit window remained green; it is not claimed as a deterministic automated regression for that race.

Final validation (Node **26.4.0**, macOS **27.0.1 / 26A434**, arm64, Swift **6.3.2**):

| Command | Result / local evidence |
| --- | --- |
| `cd service && npm ci` | passed; `/tmp/rook-lifecycle-npm-ci.log` |
| `cd service && npm test` | **57 passed**, 0 failed/skipped; `/tmp/rook-lifecycle-service-test-final.log` |
| `cd service && npm run typecheck` | passed, service + scripts; `/tmp/rook-lifecycle-typecheck-final.log` |
| `cd service && npm run build` | passed; `/tmp/rook-lifecycle-service-build-final.log` |
| `swift test --package-path observers/mac` | **10 Swift Testing tests passed**; `/tmp/rook-lifecycle-swift-test.log` |
| `scripts/mac-observer.sh build/start/status/start/stop/status` | passed with real Swift helper, retained home `/tmp/rook-mac-lifecycle-real.72fN4U`, nonproduction ephemeral port 63903; `/tmp/rook-lifecycle-real.log` |
| `python3 observers/mac/Tests/runtime-smoke.py` | passed both native HTTP fixture scenarios; `/tmp/rook-lifecycle-runtime-smoke-green.log` |
| `git diff --check` | passed before implementation commit |

One initial native-smoke invocation failed because it was mistakenly run before a release build; building through the launcher and rerunning passed. No infrastructure or runtime failure is hidden by that ordering correction. Evidence logs are transient `/tmp` artifacts, while tests and these reproduction commands are committed.

Lifecycle fixture coverage: real detached supervisor/signals/process checks with only `swift` replaced by a temporary build tool/executable; propagated canonical home/port/log level/period; build command; idempotence; status; running-build refusal; changed config refusal; distinct simultaneous homes/configurations; copied-home and wrong-checkout records; live wrong PID; dead PID recovery; supervisor SIGKILL orphan recovery; invalid period without private input echo; oversized/unknown log output dropped; rotation to three bounded files. Native lifecycle fixture test is macOS-only; configuration regression runs cross-platform.

## Configuration and runtime contract

- `observerConfiguration()` shares the service resolver: actual environment > root `.env` > selected home `config/settings.yml` > defaults. Home: actual environment > root `.env` > `~/.rook`. Unknown YAML keys remain invalid except the approved additive observer key.
- `OBSERVER_REACTIVATE_PERIOD_SECONDS`: default 60; decimal positive whole seconds 1–2147483, no Chrome alarm minimum. Empty, fractional, signed, whitespace/exponent environment values, nonnumeric values and timer overflow fail with fixed diagnostics.
- Invalid observer-only values are ignored by ordinary `configuration()`. Service startup/config shape remains unchanged otherwise; existing service/script tests pass.
- Launcher exports canonical `ROOK_HOME`, normalized decimal `ROOK_PORT`, `LOG_LEVEL`, and resolved observer period. Swift uses the existing runtime environment validation and never reads YAML/.env/home state. Native executable is discovered via `swift build ... --show-bin-path`.
- Start/build invoke a release Swift build. Existing matching running instance is reused without rebuilding; explicit build requires stopping first. Root shell installs missing service dependencies. No service/client build or startup is performed.
- Start waits for supervisor/helper liveness and a short immediate-failure window, **not** service connectivity, app eligibility or successful activation. A nonrunning status exits successfully and prints that state; ownership/config errors exit 1.

## Ownership and shutdown contract

- Private `ROOK_HOME/run/mac-observer.json` stores canonical checkout/home, port/log level/period, UUID marker, supervisor/helper PIDs and process start times, executable. Runner publishes records atomically with mode 0600; directories are created 0700.
- Separate `run/mac-observer.lock` serializes selected-home operations. A crashed launcher lock requires manual confirmation that the launcher exited before removing only that lock; no automatic lock stealing.
- Live identity requires expected start time, executable/script path and unique token argument. Wrong checkout/home/config or a live PID mismatch refuses operation before any signal. No port/name kills or forced SIGKILL.
- Supervisor forwards SIGTERM/SIGINT to its helper and waits for helper exit. Stop verifies both identities before SIGTERM, then only waits up to 10 seconds. It retains ownership if the helper fails to terminate. PID reuse during the wait does not cause a signal to the replacement.
- Dead records are removed. A verified orphan from a dead supervisor is stopped, not adopted; start may then rebuild/restart. Status also performs this stale/orphan cleanup before returning not-running. Tests deliberately SIGKILL only their own supervisor to prove orphan recovery.
- Ordinary shutdown removes the record; logs persist. Helpers are not launched at login. No managed helper remains from validation.

## Privacy and retention

- Supervisor drops stdout. stderr is streamed with a 1024-byte line bound; oversized/malformed/unknown output is discarded.
- Only reconstructed `rook.mac-observer` JSON with fixed operation/outcome vocabulary is persisted; extra fields cannot escape. No app names/IDs, metadata, environment values, private paths or raw error/build output are logged.
- `logs/mac-observer.log`, `.1`, `.2`: **64 KiB each**, **192 KiB total**, retained across restart, mode 0600 when created. Compiler subprocess capture is bounded by Node's exec buffer and timeouts; generic build failures direct developers to run Swift directly rather than retain source paths.
- Native `LOG_LEVEL` still controls diagnostics. The launcher emits only allowlisted static errors; ownership records contain local control paths/settings/tokens and must remain private.
- Ownership/log protections are accident prevention, not a same-user hostile-process/filesystem sandbox; no broader service-script hardening was introduced.

## Limits / parent integration and capabilities findings

- No real-service/web-client/Finder/Notes product QA is claimed here. Actual helper liveness and clean stop are verified, plus the existing native ephemeral HTTP smoke; parent still owns focus changes, TTL/GC, service outage/restart, client QA, lock/wake checks and fresh independent review.
- Actual real-helper smoke reported only fixed started/stopped diagnostics; this proves lifecycle, not current app eligibility or delivered presence. No Accessibility/Automation prompt was required or bypassed.
- Only this Mac/toolchain is verified; no wider platform guarantee. macOS ps start-time/argv checks have a documented shutdown window handled by wait-only polling. A supervisor SIGKILL can leave a helper until the next selected lifecycle operation recovers it; there is no persistent watchdog/launch agent.
- Keep identical effective settings when stopping. Restore prior configuration before stopping a helper if settings were changed; mismatched settings deliberately fail closed.
- Capabilities can reuse this resolved environment/build/ownership/log contract without another Swift settings parser. Native discovery content/path diagnostics must not be added to the retained fixed-category log vocabulary. Any future presence/capability payload work belongs to the native/service capability seams, not this supervisor.
- Parent should incorporate relevant findings into `capabilities-findings.md`, complete awareness integration/QA/review, then dispatch mac-capabilities immediately as authorized. Shared docs/task progress and archival remain parent-owned.

## Integration follow-up: diagnostic-burst shutdown starvation

**Fix SHA: `4cca4f9bb5d2c87041889ad538db20d883483493`.** This section supersedes the initial validation counts above. A subsequent handoff-only commit contains this section; cherry-pick the fix and handoff commits into integration after its QA writer stops.

### Report and ownership

Parent revived this component after independent integration's serialized suite passed 56/57 and the owned launcher test failed `stop` with `Mac observer did not stop; ownership retained` (~23s). Read-only inputs: `/tmp/rook-integration-evidence/service-serial.log` and integration `TASKS/WIP/2026-10-16-mac-observer/launcher-defect.md`. Verified this assigned branch initially clean at `8750fa4e1bf8db5c60d2c547d71968810381c8d2`. No integration/main/native source edits, no signals to integration QA processes, no nested agents or worktree creation.

Five initial focused runs and one serialized full suite in this component worktree passed without the fix. The old test swallowed cleanup errors and deleted temporary ownership records even when stop failed; therefore neither integration evidence nor those passing retries establishes the exact historical failing stop. Do not claim a specific original stop step, recovered process snapshot, or proven cause for the separate integration npm-ci/esbuild SIGKILL.

### Proven mechanism and smallest repair

The supervisor previously performed `exists/stat/append` synchronously **for each diagnostic line**, inside the pipe data callback. A pipe read containing hundreds of lines could monopolize the Node event loop for many seconds on a slow log sink, preventing its SIGTERM handler from forwarding shutdown to the helper. Its retained byte bound did not bound this per-read I/O amplification.

Added a deterministic regression: start the actual detached supervisor with an isolated helper; inject a 25ms append latency only for that fixture's retained log via a Node preload; trigger a single burst of 1000 valid diagnostics; call the unchanged real launcher `stop`. This uses temporary owned processes/files, not machine-wide load or QA-tree resources. Before repair it reproduces the same timeout message in **23.4s**, including the retrying cleanup. The record is preserved if cleanup cannot verify shutdown. After the event loop eventually resumed, the original red fixture was positively identified by its own record checkout and recovered through this worktree's launcher; no fixture helper was left running.

Repair: reconstruct/validate each diagnostic exactly as before, accumulate **one bounded batch per pipe read**, and append/rotate batches rather than individual lines. Every batch is at most 64KiB, ordering is preserved, retained files remain three times 64KiB, malformed/oversized output remains dropped, and no arbitrary payload is persisted. No timeout extension, weakened identity check, skipped assertion or native change. The regression now completes in **~0.74s**. This proves and fixes a mechanism consistent with the historical integration symptom; deleted original evidence prevents stronger historical attribution. Independent integration rerun remains required.

Also improved the existing lifecycle fixture's failure messages to identify command/home. Cleanup now stops both selected fixture homes and removes temporary files **only after successful cleanup**, retaining private control evidence rather than hiding live processes on a failure.

### Exact follow-up validation and evidence

```sh
# Run from service/ on Node 26.4.0, same macOS/Swift toolchain as above.
node_modules/.bin/tsx --test --test-name-pattern='slow log sink' tests/mac-observer-script.test.ts
node_modules/.bin/tsx --test tests/mac-observer-script.test.ts
npm test
node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts
npm run typecheck
npm run build
# From checkout root, same isolated env for each command:
scripts/mac-observer.sh start
scripts/mac-observer.sh status
scripts/mac-observer.sh stop
scripts/mac-observer.sh status
```

- Red regression before fix: `/tmp/rook-lifecycle-followup-red-slow-log.log`, expected failed stop, 23.4s. An initial test-harness attempt lacked the launcher's `run` directory and failed readiness; that harness setup was corrected before collecting the timeout reproduction.
- Focused green: `/tmp/rook-lifecycle-followup-green-slow-log.log`, **3/3 passed**, ~6.1s total; slow-log regression ~0.74s.
- Default full `npm test`: `/tmp/rook-lifecycle-followup-full-default.log`, **58/58 passed**, 0 skipped/failed, ~7.8s.
- Exact serialized integration command in this component worktree: `/tmp/rook-lifecycle-followup-full-serial.log`, **58/58 passed**, 0 skipped/failed, ~22s.
- Typecheck/build: `/tmp/rook-lifecycle-followup-static.log`, both passed, service and scripts checked.
- Actual release helper lifecycle: `/tmp/rook-lifecycle-followup-real.log`, all four commands passed; isolated retained home `/tmp/rook-mac-lifecycle-followup-real.Rw7feT`, nonproduction port **64312**, no service listener required. Only fixed started/stopped diagnostics retained; helper stopped. This is lifecycle validation, not app/service/client product QA.
- `git diff --check`: passed before fix commit. No native source changes or additional native behavior claims.

### Remaining boundary

An arbitrarily hung filesystem call is still outside this supervisor's hard-real-time guarantees; this repair removes the demonstrated hundreds-of-sync-writes-per-callback amplification. No watchdog or forced kill was introduced. Parent should integrate both follow-up commits and repeat default/serialized service checks and paused product QA. The separate original esbuild/SIGKILL event is not explained or masked by this fix. Existing awareness/capabilities scope, ownership, privacy and integration-review gates remain unchanged.

## Checklist reconciliation follow-up

The missing checkmarks resulted from the original exclusive-write contract: launcher workers were explicitly prohibited from editing the shared todos/card, and parent owned shared progress reconciliation. I supplied the component handoff rather than modifying shared task state. Parent reconciliation did not happen; the parent has now explicitly authorized an audit of `todos.md` **only in this lifecycle worktree**. No integration/main checklist was edited.

Checked exactly seven previously open items in `todos.md`:

1. Worker review of observer documents plus capability plan.
2. Assigned-worktree/branch verification before edits.
3. Manageable scope and decision escalation.
4. §2 shared configuration precedence/observer-period boundary and tests.
5. §3 failing owned lifecycle tests (including repaired stop).
6. §3 thin owned launcher/supporting code/scripts index and isolated ownership.
7. §3 build/bootstrap/configuration propagation without a permission grant.

For item 7, the audit found bootstrap had previously been source-inspected with real `npm ci`/build evidence but its missing-dependency shell branch had not been directly exercised. Added a characterization test, **without changing production code**, which copies the actual launcher into an isolated temporary checkout and supplies npm/tsx shims: proves missing dependencies trigger `npm ci` from that checkout's `service/`, dispatch runs from any cwd, and a second invocation does not reinstall. Initial test-harness printf/path-alias assertions were corrected; they are not product regressions or TDD implementation evidence.

Latest audit validation (same Node/macOS toolchain):

- `cd service && node_modules/.bin/tsx --test tests/mac-observer-script.test.ts`: **4/4 passed**, slow-log stop ~0.63s; `/tmp/rook-lifecycle-checklist-focused.log`.
- `cd service && npm test`: **59/59 passed**, zero skips/failures; `/tmp/rook-lifecycle-checklist-full-default.log`.
- `cd service && node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts`: **59/59 passed**, zero skips/failures; `/tmp/rook-lifecycle-checklist-full-serial.log`.
- `cd service && npm run typecheck && npm run build`: both passed; `/tmp/rook-lifecycle-checklist-static.log`.

No launcher-only implementation/test item remains open. Mixed/other-owner items remain unchecked: main provisioning; native §1/§2 except shared config; aggregate native/PRODUCT/ARCHITECTURE docs; task-wide outcome/red-green acceptance; all real-service/client/focus/TTL/outage/OS QA and integration resource cleanup; task-wide findings/no-discovery verification; main sync/bookkeeping/merge/archive/worktree cleanup/integrated SHA and successor dispatch. `todos.md` identifies each remaining item's partial launcher evidence, owner and blocker. Actual stop is checked only after fix `4cca4f9bb5d2c87041889ad538db20d883483493` and successful focused/default/serialized checks. Parent must merge/reconcile this audit and obtain independent review/product QA before accepting the whole awareness task.

### Continuous checklist maintenance clarification

User clarified that any further authorized implementation/validation completion must update this worktree's checkbox/evidence in the same work interval and generate meaningful progress/checklist checkpoints for parent mirroring. Recorded that rule immediately in todos.md; final audit remains an additional gate. No implementation was restarted, no new requirement completed or checkbox changed, and the current 9 checked / 24 open state remains unchanged. Parent still owns main-visible mirroring and integration acceptance.

## Candid root cause of missing checkbox updates

I was not confused about what the launcher should implement or about what a checked box means. I treated the task's exclusive file ownership as a prohibition on writing `todos.md`. That interpretation was deliberate, not a missing-tool or inability-to-edit problem.

The exact competing instructions were:

- The task checklist said: “Update checkboxes with actual evidence, not intentions.” This communicates the task-wide tracking expectation.
- My original component assignment said: “Exclusive writes: launcher .sh entry under scripts/, supporting scripts/lib code, scripts/README.md, relevant config/service/script tests if needed, TASKS/WIP/2026-10-16-mac-observer/lifecycle-handoff.md.” `todos.md` was not in that list.
- The same assignment said: “No ... shared-card edits” and “Parent owns shared progress and main integration.” The exclusive-write list was the decisive restriction; I did not need to assume that “shared-card” alone included every planning file.
- The dispatch document separated component ownership and parent shared status/docs. The repair follow-up again limited me to the launcher/config seam and requested a lifecycle-handoff update, without adding checklist write authority.

I therefore prioritized the narrower component assignment over the broader checklist instruction and left local/shared checkboxes untouched. The instructions were clear individually but competed at the worker handoff boundary: task-wide continuous tracking was expected, while the component was told not to write its tracking file. I did not treat that as authorization to silently widen the exclusive file scope. Only the later instruction explicitly authorizing `todos.md` in **this** worktree removed that restriction.

There was also an omission on my side, distinct from the lack of write authorization. I supplied commits, test results and a general “parent owns shared progress” note, but did not provide an item-by-item checklist delta during implementation or explicitly call out at handoff that the checks were still open because I could not edit them. My completion summaries could therefore be read as fully reconciled component completion even though the parent still needed to apply the tracking updates. I should have sent actionable, evidence-backed checklist checkpoints for parent mirroring without writing outside scope; those messages did not require additional file authorization. The parent has reported that its reconciliation was also missed, but my unstructured handoff made that omission easier. It would be inaccurate to explain everything as unclear instructions or everything as simple forgetfulness.

After explicit local checklist authorization, I audited the seven launcher-owned/prerequisite items, found and filled the direct bootstrap-branch coverage gap, checked only evidence-backed completions, and kept all 24 mixed/other-owner items open. Subsequent queued clarifications arrived after implementation/validation had completed; documenting them did not complete additional requirements, so no new boxes were invented or changed.

Prevention: record the tracking owner/file permission at dispatch; if checklist writes are excluded, send the parent an exact item/evidence delta in the same work interval as completion and flag the remaining mirroring obligation explicitly. If authorized locally, update that local checkbox/evidence immediately and send the same delta for main-visible mirroring. Parent confirms incorporation rather than relying on a generic completion summary. Final audit verifies those running updates; it does not replace them. A real unresolved scope conflict would be escalated, but routine evidence/checklist progress messages do not need a new permission decision.

## Accepted P2 follow-up: failed activation log retention

Verified clean lifecycle branch at `2114fb4d522897b9ea00b16567a0f4c89ad558e3`. Read supplied review artifact and native contract: `ReportOutcome` emits `failed`; supervisor incorrectly accepts `failure`. Scope is only this diagnostic allowlist mismatch and regression coverage; native, integration/main, ownership and retained bounds remain unchanged. Added explicit pending follow-up checklist items in this worktree; parent owns actual managed-outage QA and targeted re-review.

P2 red checkpoint: existing owned-launcher fixture emits repeated native-shaped failed diagnostics carrying extra/private metadata/error fields. Stopped the fixture before reading retained files for stable assertions. Targeted lifecycle test fails exactly `native activation/failed diagnostic must survive managed retention`, exit 1, before changing production code; `/tmp/rook-lifecycle-p2-red.log`. Updated corresponding todo immediately.

P2 focused green checkpoint: changed only supervisor outcome allowlist `failure` → `failed`. `cd service && node_modules/.bin/tsx --test tests/mac-observer-script.test.ts` passes **4/4**, `/tmp/rook-lifecycle-p2-focused-green.log`; regression verifies retained failed records have exactly component/operation/outcome and no private marker. Existing ownership, shutdown, rotation/size and bootstrap tests still pass. Checked implementation/focused step immediately; full service/static checks and parent acceptance remain open.

P2 full-validation/commit checkpoint: `cd service && npm test` passes **59/59** (zero failures/skips), `/tmp/rook-lifecycle-p2-full.log`; `cd service && npm run typecheck && npm run build` passes service/scripts checks, `/tmp/rook-lifecycle-p2-static.log`; `git diff --check` passes. The one-word fix, failing-before/passing-after regression, immediate todo updates and this handoff are committed together; exact resulting SHA is returned in the completion artifact. No native source changes, no main/integration writes or process signals, no changes to identity/ownership/log bounds. Existing task checkmarks were preserved. All three new component P2 items are complete; parent integration + actual managed outage log verification + fresh targeted reviewer recheck remain unchecked. Full task/integration acceptance is not claimed here.

Reproduce red (before allowlist correction): `cd service && node_modules/.bin/tsx --test --test-name-pattern='Mac owned launcher' tests/mac-observer-script.test.ts`, exit 1 with missing `activation/failed` retention assertion, `/tmp/rook-lifecycle-p2-red.log`. Reproduce green from fixed commit: same targeted command or full focused file command above, followed by npm test/typecheck/build. The fixture sends `failed` records carrying private extra metadata/error values; stable retained-log inspection after owned stop requires canonical three-field JSON and absence of those values across all bounded retained files. This is managed-launcher fixture coverage; actual native/service outage-log confirmation remains parent QA's explicit next step.
