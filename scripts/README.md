# Scripts

Run from any directory; Node >=24 and npm required. See [configuration](../ARCHITECTURE/environment-service.md#configuration).

- `run.sh [start]`: install missing/outdated dependencies, build changed sources, start Fastify in background; reuse only the selected verified managed instance. Obeys resolved settings; **does not force a development home or port**.
- `run.sh stop`: stop only the selected owned process. No port-based killing; mismatched ownership fails closed.
- `mac-observer.sh [start|status|stop|build]`: explicitly manage the per-user Swift foreground-app helper (macOS only, logged-in GUI user). Bootstraps service Node dependencies and builds the Swift release executable on start/build; no service startup, native UI, Accessibility grant or login startup. The helper reports presence plus read-only bundle capabilities (`agents.md`, skills, AppleScript SDEF index). See [Mac observer lifecycle](#mac-observer-lifecycle).
- `seed.sh`: upsert four public examples through the API (documentation and notes skills, llms.txt, reminders, metadata, an environment with archive-shaped multi-file skills `web:skills.example.test`, and an empty-capability environment). Repeat-safe; does not clear other data. Refuses canonical `~/.rook` (also case-folded aliases) **or** port `7665`, and anything except the matching script-managed server.
- `stub-site.sh [start|stop]`: serve the deterministic demo website (single-file, tar.gz and ZIP skills, nested `/docs/` and `/project/no-file/` levels, `llms.txt`, and a section of deliberately excluded hostile archives) on loopback for hands-on discovery demos with the Chrome observer. Requires `STUB_SITE_PORT` (1024-65535); refuses 7665, the selected Rook service port and the production `~/.rook`; ownership record and log under `ROOK_HOME` (`run/stub-site.json`, `logs/stub-site.log`); `stop` only stops the owned process. Needs `observers/chrome` dependencies (installed on first use).
- `check-chrome-webmcp.sh [--port PORT] [--live]`: inspect saved PizzaMaker WebMCP tools in the existing server (ROOK_PORT or 7665); optionally verify a no-change live call. JSON output and exit status, no startup/seed/browser launch. See [Chrome setup](../observers/chrome/SETUP.md).
- `qa.sh [Playwright args]`: create a temporary home/free nonproduction port, start/seed, run Chromium tests, stop; retain home/logs and print its path. First install browser: `cd client && npm ci && npx playwright install chromium`.

```sh
# From the repository root; .rook-demo/ and .rook-dev/ are auto-created and ignored.
export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
scripts/run.sh
scripts/seed.sh
open http://127.0.0.1:17665/rook/client/
scripts/run.sh stop
```

Artifact stores: Rook reads `ARTIFACT_STORES` (default: this checkout's `demo-artifact-store` and `ROOK_HOME/artifact-store`; set it as a comma-separated list in the environment or a YAML list in `settings.yml`, absolute/`~/`/`file://` paths only) on every activation, so an isolated QA run can point at a temporary store with `ARTIFACT_STORES=/tmp/my-store scripts/run.sh` and edit packages without restarting. Activation answers `200 {"injections": [...]}` (never `204`); with the extension loaded, visiting https://chimera-vocal-synth.vercel.app/ injects the `chimera_` tools from the demo store.

Discovery demo (separate port for the stub site; set the service port in the extension options, then visit the printed URL, for example `/docs/guide`):

```sh
export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665 STUB_SITE_PORT=17666
scripts/run.sh && scripts/stub-site.sh
# ... browse http://127.0.0.1:17666/docs/guide and open the client
scripts/stub-site.sh stop && scripts/run.sh stop
```

Use distinct homes **and** ports for concurrent worktrees. Same variables must be supplied to start, seed, and stop. Stop/start after source changes; reuse intentionally keeps the existing running build. Restart keeps every environment activated within the activity window (`ENVIRONMENT_ACTIVATION_TTL_SECONDS`, 1800s by default); start with `ENVIRONMENT_ACTIVATION_TTL_SECONDS=1` to see the list empty while saved data stays readable, and reseed to reactivate the examples.

Adopting schema v5: stop the service, then delete only that home's `rook.sqlite`, `rook.sqlite-wal`, and `rook.sqlite-shm` if present — this deletes saved database artifacts, so preserve anything important first. Reload the observer (rebuild, then `chrome://extensions` reload) and reseed. There is no migration: startup refuses any earlier schema with reset guidance and never deletes databases itself. After changing observer sources, rebuild and reload the extension; after changing extension options, the next alarm/startup picks them up.

Logs: `ROOK_HOME/logs/service.log` (rotating Pino); `logs/launcher.log` (startup failures only for managed runs). Browser DevTools Console: `rook.client` operation/outcome/status/requestId; correlate `grep '<requestId>' "$ROOK_HOME/logs/service.log"`. Native browser network diagnostics may also appear. Application polling logs record only first failure and recovery, never payloads or URLs.

Ownership record: `ROOK_HOME/run/instance.json` (private token, PID, canonical home, port, checkout). Never copy it across instances. Dead PIDs are recovered; live mismatches are refused. If a script crashes leaving `run/lock`, confirm that script has exited before removing **only that lock** and retrying. Startup refuses occupied ports and prints the log location on failure. Seed guards are accident prevention, not a sandbox against same-user malicious processes.

## Mac observer lifecycle

Node >=24, npm and the Swift toolchain are required. From any directory:

```sh
export ROOK_HOME="$(mktemp -d /tmp/rook-mac-demo.XXXXXX)" ROOK_PORT=17665
export OBSERVER_REACTIVATE_PERIOD_SECONDS=60 LOG_LEVEL=info
scripts/mac-observer.sh build
# Start an isolated service separately with scripts/run.sh if desired.
scripts/mac-observer.sh start
scripts/mac-observer.sh status
scripts/mac-observer.sh stop
# Development diagnostics (compiler output is not retained by the launcher):
swift test --package-path observers/mac
swift build --package-path observers/mac -c release
python3 observers/mac/Tests/runtime-smoke.py  # requires the release build
cd service && node_modules/.bin/tsx --test tests/mac-observer-script.test.ts
```

Resolution is actual environment > checkout `.env` > selected `ROOK_HOME/config/settings.yml` > defaults. Home follows the existing resolver (actual environment > `.env` > `~/.rook`). The Mac observer additionally accepts `OBSERVER_REACTIVATE_PERIOD_SECONDS` in all three settings sources: default 60, decimal positive whole seconds, maximum 2147483, no Chrome 30-second floor. Invalid observer settings fail observer launch but do not prevent service startup. Unknown other YAML keys still fail. Swift receives resolved `ROOK_PORT`, `LOG_LEVEL` and observer period; it does not parse settings. Port is normalized to decimal before export. Home is canonicalized and exported for ownership; Swift does not store data there. Defaults are production settings, so always override home and port for tests/demos.

`start` is idempotent for the exact selected checkout/home/port/log-level/period. Stop and restart after changing sources or settings; `build` refuses a running selected helper. Same resolved values must be supplied for start/status/stop. Different homes are independent; another checkout or configuration using the same home fails closed. This never claims a port or requires the service to be running.

Private record: `ROOK_HOME/run/mac-observer.json`, containing checkout, canonical home, resolved settings, supervisor/helper PIDs and start times, executable and unique command-line identity tokens. The detached Node supervisor owns Swift shutdown and log handling. Every signal checks process identity; no name/port kills, PID-only adoption, or forced SIGKILL. Dead records are recovered, and an orphan from a dead supervisor is stopped only after verifying its own identity. A live mismatch is refused. Do not copy/edit ownership records. These checks prevent accidents, not malicious same-user tampering. If a launcher crashes while holding `run/mac-observer.lock`, verify it has exited before removing **only that lock**. A nonterminating helper retains ownership for inspection.

Native capability coverage: `swift test --package-path observers/mac` (fixture bundles, bounds, symlinks, lifecycle). Real-app checks move the foreground app, so run them only with an isolated home/port and when focus interference is acceptable.

Logs: `ROOK_HOME/logs/mac-observer.log`, `.1`, `.2`: at most 64 KiB each, 192 KiB total, retained across stop/start. Only reconstructed fixed-category native JSON diagnostics are stored; stdout, unknown/malformed/oversized lines and raw build errors are discarded. No app identity, metadata, private path or environment value is logged. `LOG_LEVEL=silent` suppresses ordinary runtime diagnostics. Build failure diagnostics are deliberately generic; run the direct Swift build command for developer output. Status is process-liveness/ownership, not proof of GUI-session eligibility, current focus, API connectivity or successful activation. Startup detects immediate process failure, not service availability. Real Finder/Notes/service/client integration and lock/wake QA remain separate checks.
