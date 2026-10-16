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
- `TASKS/WIP/mac-observer/lifecycle-handoff.md`: this handoff.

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
