# Integration checkpoint: launcher shutdown failure

Integration base `429cb73`, branch `mac-observer`, initially clean; no component edits.

## Observed failure

On macOS 27.0.1 (26A434), arm64, Node v26.4.0, Swift 6.3.2:

```sh
cd service
npm ci
node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts
```

56/57 tests pass. `tests/mac-observer-script.test.ts:40` fails after 23085 ms:

```text
Command failed: .../.worktrees/mac-observer/scripts/mac-observer.sh stop
Mac observer did not stop; ownership retained
```

The asynchronous command error does not identify which `await run('stop')` failed. Do not infer a particular assertion or shutdown race from this output alone. Test cleanup also calls stop (errors swallowed), then deletes its temporary tree unconditionally. Thus the ownership record was unavailable to integration diagnosis; no record/token snapshot can honestly be provided. Owner should preserve records and identify the precise step in a focused reproduction.

## Configuration and fixture

The test creates `mkdtemp(tmpdir()/rook-mac-launcher-)`, home `home`, a fake Swift build tool, and a Node executable fixture named `rook-mac-observer`. Main settings: ROOK_PORT=17665, LOG_LEVEL=debug, OBSERVER_REACTIVATE_PERIOD_SECONDS=2. Second home `other` uses port 17666. No real service listener is required by this fixture. Helper emits heavy allowlisted stderr; SIGTERM changes process.title to `exiting` and exits after 100 ms. The real detached supervisor/process checks/signaling/logging are exercised.

## Process inspection and cleanup

An initial `ps -axo pid,ppid,comm` showed Node 5319 (parent 1), esbuild 5370 and Node 5398 (parent 5319). This was insufficient attribution; none was signaled. Follow-up `ps -p 5319,5370,5398 -o pid,ppid,lstart,args` returned only its header: all had exited before inspection. Searching the task temporary directories for `mac-observer.json` found no records. Focused full-argv process search found no `rook-mac-launcher-`, `mac-observer-runner`, `rook-mac-observer`, or `scripts/lib/mac-observer` processes. No cleanup signals were sent and no owned QA processes remain identified. No actual GUI switching/service QA had started.

## Other validation / evidence

- `/tmp/rook-integration-evidence/native.log`: Swift 10 tests, release build and both native HTTP fixture smoke scenarios pass.
- `/tmp/rook-integration-evidence/client.log`: npm ci, typecheck, build, Playwright Chromium installation pass.
- `/tmp/rook-integration-evidence/service.log`: original `npm ci && npm test && npm run typecheck && npm run build` fails at default npm test, 55/57 pass. Nested npm ci esbuild version subprocess received SIGKILL. Concurrent bootstrap/resource contention is only a hypothesis. Static checks were not reached in that chained command.
- `/tmp/rook-integration-evidence/service-serial.log`: supervisor-approved single serialized retry above, 56/57 pass; stop failure remains. No further retry attempted.
- `/tmp/rook-integration-evidence/service-static.log`: independently run `cd service && npm run typecheck && npm run build`, both pass.

These logs are transient local evidence, not committed private app data. Reproduce with the exact serialized command after owner repair; do not claim default npm test passed. Integration actual product QA is paused pending component-owner fix/integration. No new native capability implementation or documentation of unverified behavior has been added.
