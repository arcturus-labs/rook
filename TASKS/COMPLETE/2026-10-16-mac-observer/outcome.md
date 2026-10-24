# Mac observer integration outcome

Current status: accepted after full real-product QA, repaired diagnostics, actual managed-outage verification and clean independent fix review. Synced current main `963373a` into candidate `9c97d36`; post-sync service npm test 59/59, typecheck/build passed (`/tmp/rook-observer-final-sync-{test,typecheck,build}.log`). Product fix `a4374cf`, QA follow-up `5c8731c`, reviews in review.md/review-follow-up.md. Locally integrated at `369fe6b`, original component ancestry recorded at `97195e9`. Archived under `TASKS/COMPLETE/2026-10-16-mac-observer/`; all three clean merged observer worktrees/branches removed after process check. Capabilities dispatch proceeds immediately from the committed archival baseline; no capability code is included. Historical blocked checkpoints below are preserved, not current blockers.

## Historical blocked checkpoint

Integration started at clean `429cb73` on branch `mac-observer` in the assigned `.worktrees/mac-observer`. Read project instructions, task/WIP, capability successor checklist, product/architecture and existing QA scripts. No component behavior edits.

Validation and exact commands/results are recorded in [launcher defect](launcher-defect.md). Native tests/release build/HTTP smoke, client install/typecheck/build/browser install and service static checks passed. Default full service tests failed (55/57), and the single approved serialized retry failed (56/57) at owned launcher stop. Stop failure requires component-owner repair; actual real-service/Finder/Notes/third-app/browser product QA has **not run**. No fixture smoke is claimed as real-service proof. Lock/sleep on the actual OS is unverified.

Toolchain: macOS 27.0.1 / 26A434, arm64, Node 26.4.0, Apple Swift 6.3.2, target arm64-apple-macosx28.0.

## Hands-on walkthrough

Not yet validated: use a new temporary ROOK_HOME and free nonproduction port with matching helper/service settings, short observer period and isolated TTL/GC; start service and helper, switch Finder/Notes/third regular app without touching documents, re-query NSWorkspace frontmostApplication, and inspect the existing client list/detail. Stop both selected owned instances and restore prior focus. This is the remaining QA procedure, not a successful test report or human acceptance gate.

## Evidence and remaining work

Local logs: `/tmp/rook-integration-evidence/{native,service,service-serial,service-static,client}.log`. Durable privacy-safe failure evidence and cleanup inspection: [launcher-defect.md](launcher-defect.md). No actual product QA resources were started; no signals were sent to ambiguously identified processes. No staged files remain after checkpoint commit.

Product/architecture corrections, capabilities-findings aggregation, sections 4–5 actual-product evidence, and integration acceptance remain pending. Parent owns fresh review, final merge/archive/checklist and immediate serial capabilities dispatch after observer acceptance; this blocked checkpoint does not satisfy that gate.

## Follow-up checklist audit — run ended, task incomplete

Checkpoint commit `8912566` ended the first integration run at the launcher blocker; it did not finish Mac Observer. I did update two preparation checkboxes and a section-4 status paragraph then, but failed to reconcile the completed component/native boxes despite authorization. That was my bookkeeping omission: I prioritized the blocked defect handoff and treated the mixed checklist too coarsely instead of marking supported completed substeps. The failure justified pausing product QA, not leaving evidence-backed progress unchecked.

The bounded follow-up audit reread both component handoffs, dispatch evidence, actual integration logs/defect and native policy/adapter/test seams. It checks preparation, native implementation/TDD/component tests and shared configuration work with source/evidence citations. Red chronology is explicitly attributed to component handoffs, not claimed independently reproduced. Mixed lifecycle/validation/cleanup requirements remain open with completed substeps. Section 3 remains for the exclusive launcher owner's audit; earlier component greens do not override the integration stop failure. No new tests, actual product QA, source edits, main writes or process starts were performed in this audit.

Remaining gates: launcher owner fix/integration and passing full suite; isolated real helper/service/focus/client QA and cleanup; durable product/architecture updates; capabilities findings; independent review and parent-owned integration/archive. Maintain the checklist during work and audit every owned box against evidence before handing off, for all remaining stages and the successor. No task-complete claim is authorized while acceptance boxes remain incomplete.


## Resumed integration: independently validated repair and actual product

Started from clean assigned `mac-observer` at parent-integrated `cf935f3` (repair tip `2114fb4`, production repair `4cca4f9`). No component behavior edits. Initial failures above remain recorded; the original esbuild SIGKILL is unexplained and is not claimed fixed by launcher batching. No recurrence in the resumed checks.

### Exact commands / test report

From repository root, on the same macOS 27.0.1 / 26A434 arm64, Node v26.4.0, Swift 6.3.2:

```sh
(cd service && npm test && npm run typecheck && npm run build)
swift test --package-path observers/mac
swift build --package-path observers/mac -c release
python3 observers/mac/Tests/runtime-smoke.py
(cd client && npm run typecheck && npm run build)
node TASKS/WIP/2026-10-16-mac-observer/qa-product.mjs
```

- Default full service suite **59/59**, no failures/skips; service/scripts typecheck and service build pass. `/tmp/rook-integration-evidence/service-repaired.log`.
- Native **10 Swift Testing tests**, release build and both executable HTTP fixture scenarios pass. `/tmp/rook-integration-evidence/native-final.log`. Lock/sleep/session, quit/no-foreground and stale completion checks are injected/native tests, not actual OS disruptions.
- Client typecheck/build pass. `/tmp/rook-integration-evidence/client-final.log`. Earlier `npm ci` for both projects and Playwright Chromium installation passed as recorded above; repair changed no dependency files.
- Actual product harness passes all ten checkpoints below. `/tmp/rook-integration-evidence/product-third.log`. First two harness attempts failed only because a strict `No capabilities` locator evaluated the old list during React route rendering; waiting for URL alone was insufficient. Harness now waits for the detail's `Capabilities` section before asserting its contents. Both failed attempts stopped owned service/helper and restored prior focus. These are harness corrections, not product defects or TDD reds.
- Runtime/launcher behavioral red→green history remains attributed to their committed handoffs. This integration work adds QA harness and docs only; no new product behavior or capability discovery.

### Durable actual-product evidence

Command: `node TASKS/WIP/2026-10-16-mac-observer/qa-product.mjs`. Source and assertions are committed next to this outcome. Successful isolated home: `/var/folders/bg/0268b14n1xd_3lnfz7511hpc0000gn/T/rook-mac-product-u79XrN`, nonproduction port **64553**. Period **1s**, TTL **6s**, GC **1s**. No seeding or production home/port/data. Retained `qa-summary.json` records checkpoints and cleanup; service/helper logs remain in that private temporary home. Second isolated helper home `rook-mac-other-idTrCF` is also stopped.

Passed checkpoints:
1. Actual script-managed service and release helper started, not a fixture HTTP substitute.
2. Finder, Notes and Calculator were foregrounded through app-level activation; compiled native probe independently re-queried NSWorkspace and required matching regular foreground IDs.
3. Real API exposed `mac:com.apple.finder`, `mac:com.apple.Notes`, `mac:com.apple.calculator`, each with only display-name `title` metadata and no capabilities.
4. Headless real Chromium used semantic link/text locators to navigate existing client list → app detail → metadata for each app, verifying no capabilities/reminders and exact returned metadata.
5. With Calculator still actually focused, waited 9.5s: only Calculator remained active; Finder/Notes expired through TTL/GC. Saved Finder detail remained readable.
6. Stopped helper only: real service stayed reachable; after 9.5s active set was empty.
7. Focused Finder and restarted helper: Finder reappeared through current startup sampling.
8. Stopped service with helper alive: client retained Finder row and showed outage alert. Focused Notes then Calculator during outage, allowing periodic failed reports. Restarted service: only Calculator became active, no stale Finder/Notes replay; client alert cleared and Calculator row appeared.
9. Started second-home helper; stopping first-home helper preserved second helper status and service reachability. Stopped second helper separately.
10. Restarted service with helpers stopped: active set empty, saved Finder detail still readable.

Cleanup assertions passed: selected helper stopped, second-home helper stopped, selected service stopped, native focus restored to the pre-QA application. A focused process inspection afterward found no owned helper/runner/product-home processes (the inspecting shell command itself is not a helper). Retained homes are evidence, not running resources. No app was quit merely for QA and no documents were read/edited. App quit behavior is injected native coverage; actual quitting was not exercised.

### Reproducible hands-on walkthrough (separate from test report)

Prerequisites: Node ≥24, service/client dependencies, Swift, active logged-in Mac GUI session, and Playwright Chromium (`cd client && npx playwright install chromium`). From this checkout run the exact validation commands above, then the committed product harness. It chooses a new temporary home/free nonproduction port, builds its QA-only native focus probe, starts real service/helper, foregrounds Finder/Notes/Calculator, asserts native/API/browser evidence and lifecycle behavior, restores prior focus, and stops its owned instances in a finally block. It prints its private evidence home. Do not use production settings or seed normal data. Do not manually edit ownership records; use the identical resolved settings for any needed cleanup.

For manual inspection instead, export a fresh temporary ROOK_HOME and free nonproduction ROOK_PORT, set observer period/TTL/GC as above, start `scripts/run.sh` and `scripts/mac-observer.sh`, open the printed service's `/rook/client/`, and switch those apps without editing documents. Inspect list/detail/metadata; leave one focused beyond TTL+GC, then stop helper and observe expiry. Stop both selected scripts with the same settings. The automated harness, not this suggested manual procedure, supplies the acceptance evidence; there is no human QA gate.

### Documentation, handoff and owned-box audit

Updated PRODUCT/environments.md and ARCHITECTURE/external-observers.md/environment-service.md for implemented app-level NSWorkspace/no AX presence, current lifecycle, script ownership, settings precedence and observer-only YAML. Capabilities remain future work. Wrote capabilities-findings.md aggregating runtime/launcher seams and actual QA, explicitly distinguishing unprobed bundle URLs/SDEF/nested ownership/Automation from evidence.

Checklist updates accompanied validation, actual QA and docs/findings work; meaningful progress checkpoints sent to parent for mirroring. Final owned-box audit leaves no integration QA/docs/findings requirements unfinished. Section 6 parent review/shared-state sync/final merge/archive/worktree cleanup/integrated-SHA/successor dispatch remain open. Integration QA/docs/evidence commit: `b43edc1263437d4793c9903c2326f886c6ae7ff0`; this follow-up records that SHA, not an accepted main SHA.

Residual caveats: no disruptive actual OS lock/sleep; private screen-lock notification conventions need cross-version caution. Only this Mac/toolchain verified. Cancellation cannot recall an accepted activation. No native capabilities/execution/Automation grant verified. Parent must perform fresh read-only review, accept/integrate/archive awareness, then immediately dispatch mac-capabilities with the accepted SHA and archived capabilities-findings.md. Ending this worker run is not completion of both serial tasks.

## Accepted review P2 — actual managed failure diagnostics

Parent applied `a4374cf` to this clean integration tree: managed allowlist now accepts native `activation/failed`. Integration changed only QA harness/checklist/outcome; no product-source edits. Prior product evidence above remains valid and preserved.

Exact integrated commands:

```sh
(cd service && npm test && npm run typecheck && npm run build)
node --check TASKS/WIP/2026-10-16-mac-observer/qa-product.mjs
node TASKS/WIP/2026-10-16-mac-observer/qa-product.mjs --managed-outage-only
```

Results: default **59/59**, no skips/failures, service/scripts typecheck and build pass (`/tmp/rook-integration-evidence/service-p2.log`). Harness syntax and focused actual-product check pass (`/tmp/rook-integration-evidence/product-p2-focused.log`). Same previously recorded macOS/Node/Swift toolchain. No unrelated native/client behavior changed, so their prior validation is retained rather than redone.

The new optional harness mode reuses actual service/helper setup, temporary home/free port, compiled native app-level focus probe, cleanup and focus restoration, but omits unrelated browser/TTL/isolation checks already proved above. Actual home `/var/folders/bg/0268b14n1xd_3lnfz7511hpc0000gn/T/rook-mac-product-nXKmfD`, port **64776**, period 1s. Finder was actually focused and delivered to the real service; stopping the service while helper remained running produced a **new failure count 0 → 1** in the managed retained log. Restart recovered actual current native focus through the real API. Exact three-field/fixed-vocabulary validation of every retained record excludes app names/IDs, metadata, private paths, raw errors/response bodies or arbitrary extras; every existing retained file was ≤65536 bytes. Both `failed` and `success` remained after shutdown.

Privacy-safe retained log, in order:

```jsonl
{"component":"rook.mac-observer","operation":"runtime","outcome":"started"}
{"component":"rook.mac-observer","operation":"activation","outcome":"success"}
{"component":"rook.mac-observer","operation":"activation","outcome":"success"}
{"component":"rook.mac-observer","operation":"activation","outcome":"failed"}
{"component":"rook.mac-observer","operation":"activation","outcome":"success"}
{"component":"rook.mac-observer","operation":"runtime","outcome":"stopped"}
```

Retained `qa-summary.json` confirms helper stopped, service stopped and prior focus restored. No production home/port/data, private documents or disruptive transitions used.

An initial attempt to rerun the extended **full** product harness (`/tmp/rook-integration-evidence/product-p2.log`, home `rook-mac-product-Lm1GWj`, port 64745) passed Finder/Notes/Calculator native/API/client checks, then correctly failed its unrelated current-only dwell assertion: actual native focus was Notes, not expected Calculator, after 9.5s. Cause of that focus change is unknown; no component misreport or infrastructure setup failure is inferred. Cleanup stopped both owned instances/restored prior focus. The focused diagnostic mode avoids requiring that unrelated dwell again; it does not relabel the failed full rerun as passed or replace prior full-product evidence.

Diagnostic/static checklist substeps were updated immediately as completed and parent notified for mirroring. Final owned-box audit: diagnostic QA now complete; combined P2 item remains open for the independently owned reviewer recheck. Parent review/shared sync/merge/archive/worktree cleanup/accepted-SHA and immediate successor dispatch remain open. No capability discovery implemented or restarted. Findings from prior QA remain unchanged.
