# Mac observer native-runtime handoff

## Revision and ownership

- Runtime implementation commit: `fc7fe0b85840df586973b3b98e5a030b8c7e9aca`.
- Branch/worktree: `mac-observer-runtime`, `.worktrees/mac-observer-runtime`.
- Verified clean starting revision: `567652c8b43fd73c2f3fe4c0e1d2afa03d63d2f9`.
- Native-runtime portions of approved sections 1–2 only. Writes are confined to
  `observers/mac/` and this handoff. No launcher/service/client/shared-card edits,
  main-checkout writes, production service/home access, merges or remote push.
- This document is committed after the implementation revision above; integrate
  the branch tip to retain both. Parent owns launcher, shared status/docs, fresh
  review, actual service/client QA and successor dispatch.

## Executable and reproducible validation

From the checkout root:

```sh
swift test --package-path observers/mac
swift build --package-path observers/mac -c release
python3 observers/mac/Tests/runtime-smoke.py
# Against a separately started isolated service, never the production port:
ROOK_PORT=17665 LOG_LEVEL=debug OBSERVER_REACTIVATE_PERIOD_SECONDS=60 \
  observers/mac/.build/release/rook-mac-observer
```

Package/product: `RookMacObserver` / `rook-mac-observer`. Release executable is
`observers/mac/.build/release/rook-mac-observer`; resolve dynamically with
`swift build --package-path observers/mac -c release --show-bin-path` if needed.
No external Swift dependencies. Run as the logged-in GUI user, not root/a system
daemon. SIGTERM/SIGINT cancel timer, notification subscriptions and pending HTTP,
then exit 0. No app bundle/signing/Accessibility/Automation grant is required for
this observation path. The actual smoke run needed no permission interaction.

Final checks all passed:

- `swift test --package-path observers/mac`: **10 Swift Testing tests**, 0 issues.
  XCTest's separate wrapper prints 0 tests; the Swift Testing summary is authoritative.
- `swift build --package-path observers/mac -c release`: successful executable.
- `python3 observers/mac/Tests/runtime-smoke.py`: two real helper subprocesses
  against disposable ephemeral loopback HTTP servers. Startup + current periodic
  reports, minimal JSON shape, successful 204 handling, redirect refusal/failure,
  content-free JSON diagnostics, clean SIGTERM, no home writes and invalid
  configuration exit 64 without echoing the private-marker input all passed.
  No focus changes or user-document mutations are performed by this smoke.
- `git diff --check`: passed. Final commit workflow leaves no staged files.

Tested environment: macOS **27.0.1**, build **26A434**, arm64;
Apple Swift **6.3.2** (`swiftlang-6.3.2.1.108`, clang `2100.1.1.101`),
target `arm64-apple-macosx28.0`. Package deployment floor macOS 13 is not a claim
of verification on all macOS versions/architectures.

## Red → green evidence

Tests were written before their implementations. Exact red failures and greens:

| Slice | Red | Green |
| --- | --- | --- |
| Identity/policy, fake clock/transport, startup/focus/refresh, lock/sleep/wake/unlock, stale completion, settings | Initial `swift test` failed compiling missing `ApplicationSnapshot`, `WorkspaceSource`, `Observer`, configuration definitions. | Implemented core; 4 tests passed. |
| HTTP + native notification seams | Added transport/platform tests; `swift test` failed with missing `HTTPActivationTransport` and `WorkspaceEvents`. | Implemented bounded transport and NSWorkspace adapter; 6 tests passed. |
| Precise internal Rook namespaces | Regression test failed with **2 assertion issues**: unrelated `org.example.Rook` and `com.arcturus-labs.rookOther` were over-excluded. | Replaced broad component/prefix filter with exact/dot-delimited known namespaces; final test passes. |
| Initial/inactive/locked session probe | Added session dictionary test; red missing `isActiveSession`. | Extracted platform session predicate, tested on-console/login and initial lock state; passes. |
| Service encoded-ID bound | Regression test failed **1 assertion** for many dot-separated ID segments. | Counted service-escaped dots as 3 bytes as well as uppercase/colon; passes. |

Additional green coverage: repeated focus, browser/native coexistence, missing ID,
nonregular/system/Rook eligibility, name/ID bounds, encoded JSON keys, no-frontmost
quit behavior, idempotent startup, locked startup, rapid switch cancellation,
failed report drop, outage recovery sampling the new current app, stop ignoring
late completions, notification teardown, 204/503/302 and oversized responses.
The final suite passed again immediately before the implementation commit.
Development logs (optional transient evidence, not needed for reproduction):
`/tmp/rook-mac-runtime-{red,green-core,red-adapters,green-adapters,red-namespace,red-session,red-bounds,green-final,build-final}.log`.

## Launcher/runtime contract

Launcher resolves existing shared `.env` / settings.yml / real environment
precedence and exports **resolved** values. Swift does not parse YAML, read root
`.env`, resolve/create `ROOK_HOME`, or store state.

| Resolved variable | Direct-launch default | Runtime validation |
| --- | --- | --- |
| `ROOK_PORT` | `7665` | Decimal digits, integer 1–65535 |
| `LOG_LEVEL` | `info` | fatal/error/warn/info/debug/trace/silent |
| `OBSERVER_REACTIVATE_PERIOD_SECONDS` | `60` | Decimal digits, whole seconds 1–2147483 |

Explicit empty/invalid values fail startup, exit **64**, fixed diagnostic only.
No sign/fraction/whitespace accepted; leading zero digits are accepted. Period
bound matches positive whole seconds within the Node timer range. Mac has no
Chrome 30-second alarm floor. Defaults support direct launch but **QA must always
select an isolated nonproduction port**. `ROOK_HOME` has no native effect.

HTTP: POST ordinary `{environment_id, metadata}` to
`http://127.0.0.1:<ROOK_PORT>/rook/environments/activate`. Identity preserves bundle
ID case. Metadata is only `title` (localized application display name), or `{}`
if unavailable/unsafe. No capabilities key. Request/resource deadline **5 s**,
request **4 KiB**, discarded response **64 KiB**. Redirects are denied. Ephemeral
session disables cookies, cache, credential storage and configured proxies.
Non-2xx, transport failure and oversized response are simply dropped.

Only current focus is sampled, synchronously on the main actor, at startup,
activation/termination, periodic refresh, wake/unlock/session activation. No
historical membership, delayed identity lookup, retries, deactivation or queue.
Each new observation cancels/invalidates the previous request; late callbacks
cannot send/replay reports or produce stale completion diagnostics. Excluded/no
foreground invalidates work without retaining/refreshing the previous app.

Sleep/lock/inactive session suppress reporting. Session on-console/login flags and
screen lock are probed before reporting; NSWorkspace and distributed screen-lock
notifications cancel in-flight work. OS-delivered stale notification app objects
are ignored: adapter re-queries `frontmostApplication` instead.

Diagnostics go to **stderr**, fixed component/operation/outcome JSON only. Startup
and shutdown info; report success debug; report failure warn. `silent` suppresses
normal logs; invalid config always emits one fixed line. No raw errors, HTTP body,
identity, metadata, path or name is logged. Launcher owns retention/rotation.

## Changed files

- `observers/mac/.gitignore`
- `observers/mac/Package.swift`
- `observers/mac/README.md`
- `observers/mac/Sources/MacObserverCore/Configuration.swift`
- `observers/mac/Sources/MacObserverCore/Observation.swift`
- `observers/mac/Sources/MacObserverCore/HTTPActivationTransport.swift`
- `observers/mac/Sources/MacObserverCore/MacPlatform.swift`
- `observers/mac/Sources/RookMacObserver/main.swift`
- `observers/mac/Tests/MacObserverCoreTests/ObservationTests.swift`
- `observers/mac/Tests/MacObserverCoreTests/PlatformTests.swift`
- `observers/mac/Tests/MacObserverCoreTests/TransportTests.swift`
- `observers/mac/Tests/runtime-smoke.py`
- `TASKS/WIP/2026-10-16-mac-observer/runtime-handoff.md` (this subsequent handoff commit)

## Limitations and remaining integration checks

- **No real Rook-service/client/end-to-end QA claimed here.** The native smoke uses
  a disposable HTTP fixture. Parent must prove actual Finder/Notes/third-app
  switching, TTL/GC expiry, service restart/outage and real web-client behavior
  against an isolated real service and owned launcher.
- Lock/sleep and inactive-session transitions are injected in native tests.
  No disruptive real lock/sleep was attempted. `CGSSessionScreenIsLocked` and
  distributed `com.apple.screenIsLocked` / `screenIsUnlocked` are macOS conventions,
  not named SDK contracts; they need honest cross-version caveats. Official
  on-console/login keys and NSWorkspace session transitions provide added gating.
- HTTP cancellation cannot recall an activation already received by the service.
  This is best-effort suppression, not server-side focus validation or rollback.
  Already accepted presence expires normally. No request is retried by our code.
- System-surface exclusions are a finite list plus regular activation policy;
  no configurable allow/deny UI/list was introduced. Internal Rook namespace
  matching is exact or dot-descendant; unrelated app names alone are not excluded.
- SIGKILL/crash cannot send shutdown diagnostics; expiry remains service-owned.
  Shared launcher process ownership/log retention/build bootstrap is not implemented
  in this lane. Existing product/architecture Mac prose is parent-owned to correct.
- Fresh independent review remains required; this is component-owner evidence.

## Useful capabilities findings (handoff context, not implemented)

- NSWorkspace gives the actual foreground `NSRunningApplication` without AX; it
  has `bundleIdentifier`, `localizedName`, `activationPolicy`, and `bundleURL`.
  Runtime deliberately consumes only the first three and sends no paths. Future
  discovery should capture the **observed app's own bundle URL**, not infer it from
  process name or perform a global installed-app scan. Nested-app/source ownership
  has not been probed by this lane; do not infer parent ownership from these tests.
- `ApplicationSnapshot` is a small identity/policy seam, not a capability model.
  Keep future asynchronous discovery guarded by current focus/lifecycle generation
  before report; do not turn saved capability work into a stale activation queue.
- Ordinary activation omits capabilities entirely, allowing service-owned saved
  artifact behavior to remain unchanged. Same loopback/settings boundaries can be
  reused, but this transport intentionally has a small presence-only body bound;
  capability delivery will need its approved bounded payload tests.
- Fixtures already cover Finder/Notes IDs without requiring installed-app mutation.
  The executable smoke provides an ephemeral local HTTP harness and safe cleanup.
  No Automation permission, SDEF scan, source-path availability or legacy dictionary
  support is claimed from this awareness-only run.
- Parent should incorporate relevant findings into its shared capabilities-findings
  artifact, complete awareness QA/review/integration, then **dispatch mac-capabilities
  immediately** per the user's serial authorization.
