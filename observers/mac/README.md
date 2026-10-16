# Mac observer runtime

Per-user, app-level Swift helper. Uses NSWorkspace, not Accessibility. No native UI,
login startup, windows, documents, actions or deactivation. Read-only capability
discovery of the observed app's own bundle is described below.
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
  omit the title. No document path, process ID or window title is sent; capability pointers are bundle-local SDEF paths.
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
  `http://127.0.0.1:<ROOK_PORT>/rook/environments/activate`. This presence report
  always goes first and never contains capabilities; discovery follows separately.
  Failures drop immediately; only a new current observation recovers. Expiry and
  GC belong to the service, including after helper quit/crash.
- Requests have a 5-second request/resource deadline and a 1 MiB whole-body limit
  (escaping and all artifacts counted; the 4 KiB presence cap no longer applies).
  Responses are discarded, capped at 64 KiB. Redirects are refused; no cookies,
  cache, credential store or configured proxy is used. At most one current request
  is retained. Each new focus/period can start a fresh request, not a retry.

## Capability discovery

After sending presence, the observer reads the **actual `NSRunningApplication.bundleURL`**
of the sampled foreground app on a utility queue (never the main actor, never a full
app scan). Results are reported in a second ordinary activation for the same
`mac:<bundleId>`, and only if the current foreground app, bundle URL, session, lock
and sleep state, and observation generation still match. Any new observation,
lock, sleep or stop cancels the in-flight scan; late results are discarded. Nothing
is cached, retried, replayed or cleared; the next focus/period tick rediscovers.

Discovered, without modifying the bundle or executing anything:

- `Contents/Resources/Agent/agents.md` → `agents_md` (byte-faithful UTF-8 text).
- `Contents/Resources/Agent/skills/<name>/SKILL.md` plus supporting text files →
  `skill`. Frontmatter `name` must equal the directory and obey the service name
  grammar (parsed with pinned Yams 6.1.0, MIT, after a libyaml event preflight that
  rejects aliases and nesting over 32). Invalid skills are skipped individually.
- Every `*.sdef` (case-insensitive) in the bundle, including nested apps →
  one `applescript` capability with per-file path, relative path, owning component
  (`Contents/Apps/X.app` or the root app name), directly declared suite
  names/descriptions and XInclude `href` strings only. No commands/classes, no
  dictionary bodies, no include resolution, no entity expansion (any entity
  declaration rejects the file), no network, no subprocess, no script execution,
  no `.scpt`/legacy `.scriptSuite` handling, no App Intents/MCP/llms.txt.
- A publisher skill named `applescript` suppresses the generated capability so
  publisher content is never overwritten. Each artifact fails alone; siblings and
  base presence are unaffected.

Bounds: 20,000 directory entries, depth 32, 16 MiB total read, 3 s wall clock,
100 sources, 32 skills, 128 files per skill, 256 KiB per text file, 512 KiB per
skill, 4 MiB per SDEF, ≤512 KiB serialized AppleScript capability. Traversal is
descriptor-relative with `O_NOFOLLOW` on every component; symlinks, non-regular
files, bad UTF-8, NUL/control characters, case/Unicode path collisions and unsafe
names are rejected. Capabilities that would push the whole request over 1 MiB are
omitted deterministically (never truncated). This is best-effort against a
same-user mutator, not a sandbox. Pointers and metadata are untrusted reference
data, not authorization; the agent host owns Automation permission.

Read-only proof against installed apps: `ROOK_REAL_BUNDLE_PROBE=1 swift test --package-path observers/mac --filter realBundleProbe`
(Finder: 1 SDEF, 9 suites; Notes: 1 SDEF, 1 suite, 1 include, on the tested Mac).

## Diagnostics

Fixed-category JSON lines on stderr: component, operation and outcome only.
Startup/shutdown are info, failed activation warn, successful activation debug.
`silent` suppresses normal diagnostics; invalid configuration always emits one
fixed line. No app IDs/names, payloads, paths, HTTP bodies/status text, or raw error
messages are logged. Caller must bound/rotate retained stderr logs.

`MacObserverCore` exposes workspace/clock/transport seams for deterministic native
tests. The platform adapter samples NSWorkspace rather than trusting app objects
from possibly stale notification payloads. Discovery is a separate
`CapabilityDiscovering` seam that revalidates current focus before any report.
