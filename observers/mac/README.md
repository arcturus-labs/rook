# Mac observer runtime

Per-user, app-level Swift helper. Uses NSWorkspace, not Accessibility. No native UI,
login startup, windows, documents, capability discovery, actions or deactivation.
The repository-owned launcher resolves shared settings; this executable does not
read `.env`, YAML or `ROOK_HOME`.

## Build and test

From the repository root:

```sh
swift test --package-path observers/mac
swift build --package-path observers/mac -c release
# Actual helper against disposable loopback HTTP; needs an active eligible foreground app.
python3 observers/mac/Tests/runtime-smoke.py
# Development only: choose an isolated service/home and nonproduction port first.
ROOK_PORT=17665 LOG_LEVEL=debug OBSERVER_REACTIVATE_PERIOD_SECONDS=60 \
  observers/mac/.build/release/rook-mac-observer
```

Run in the logged-in user's GUI session, not as a system daemon/root. Stop the
owned process with SIGTERM or SIGINT. The executable creates no files. The parent
launcher owns process ownership, resolved configuration and log retention.

Tested: macOS 27.0.1 (26A434), arm64, Apple Swift 6.3.2. Package deployment floor
is macOS 13; other OS/toolchain/CPU combinations have not been verified.

## Resolved environment contract

| Name | Direct-launch default | Accepted values |
| --- | --- | --- |
| `ROOK_PORT` | `7665` | Decimal integer 1–65535 |
| `LOG_LEVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent` |
| `OBSERVER_REACTIVATE_PERIOD_SECONDS` | `60` | Decimal whole seconds 1–2147483 |

Explicit empty/invalid values fail startup with exit 64 and a content-free
configuration diagnostic. No whitespace/sign/fraction is accepted for integers.
The period uses the shared Node timer bound, without Chrome's 30-second alarm
minimum. Production defaults exist for normal resolved launch; do not use the
default port/home for QA. `ROOK_HOME` has no runtime effect.

## Observation and reporting

- Current regular foreground app becomes `mac:<CFBundleIdentifier>` (case
  preserved), with `metadata.title` containing only its localized app name.
  Missing/invalid/overlong bundle IDs are skipped; missing/unsafe/oversized names
  omit the title. No bundle/document path, process ID or window title is sent.
- Ignore accessory/background apps, known login/lock/system surfaces, the helper's
  bundle ID, and the internal Rook namespaces `com.rookkeeper.Rook`,
  `com.arcturus-labs.rook`, `com.arcturuslabs.rook`, `com.rook`, `ai.rook`
  (case-insensitive exact ID or dot-delimited descendants). Finder, Notes and
  browser apps remain eligible; native browser presence can coexist with `web:`.
- Startup, activation, termination, wake/unlock/session activation and every timer
  tick query the **current** app. Excluded/no app never refreshes a previous app.
  Repeated focus is allowed. There is no history, retained presence set or queue.
- Sleep, screen lock and inactive user sessions suppress reports and cancel work.
  Session state is probed at startup and each observation. The on-console/login
  keys are SDK APIs; `CGSSessionScreenIsLocked` and distributed
  `com.apple.screenIsLocked`/`screenIsUnlocked` are macOS conventions without a
  named SDK contract. Injected tests cover lock/sleep; disruptive actual lock/sleep
  and other OS versions are not verified here.
- Identity query and request creation run synchronously on the main actor. Each
  new observation invalidates/cancels the old request; late completions are ignored.
  Requests already received by the service cannot be recalled. Cancellation is
  best effort at that boundary, not rollback or server-side focus validation.
- POST `{environment_id, metadata}` to
  `http://127.0.0.1:<ROOK_PORT>/rook/environments/activate`. No capabilities field.
  Failures drop immediately; only a new current observation recovers. Expiry and
  GC belong to the service, including after helper quit/crash.
- Requests have a 5-second request/resource deadline and 4 KiB body limit.
  Responses are discarded, capped at 64 KiB. Redirects are refused; no cookies,
  cache, credential store or configured proxy is used. At most one current request
  is retained. Each new focus/period can start a fresh request, not a retry.

## Diagnostics

Fixed-category JSON lines on stderr: component, operation and outcome only.
Startup/shutdown are info, failed activation warn, successful activation debug.
`silent` suppresses normal diagnostics; invalid configuration always emits one
fixed line. No app IDs/names, payloads, paths, HTTP bodies/status text, or raw error
messages are logged. Caller must bound/rotate retained stderr logs.

`MacObserverCore` exposes workspace/clock/transport seams for deterministic native
tests. The platform adapter samples NSWorkspace rather than trusting app objects
from possibly stale notification payloads. Future capability work should obtain
bundle URLs inside a separate bounded discovery seam and revalidate current focus
before any eventual report; this runtime intentionally discovers nothing.
