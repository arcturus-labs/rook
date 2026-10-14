# Scripts

Run from any directory; Node >=24 and npm required. See [configuration](../ARCHITECTURE/environment-service.md#configuration).

- `run.sh [start]`: install missing/outdated dependencies, build changed sources, start Fastify in background; reuse only the selected verified managed instance. Obeys resolved settings; **does not force a development home or port**.
- `run.sh stop`: stop only the selected owned process. No port-based killing; mismatched ownership fails closed.
- `seed.sh`: upsert three public examples through the API (two skills, llms.txt, reminders, metadata, empty-capability environment). Repeat-safe; does not clear other data. Refuses canonical `~/.rook` (also case-folded aliases) **or** port `7665`, and anything except the matching script-managed server.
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

Use distinct homes **and** ports for concurrent worktrees. Same variables must be supplied to start, seed, and stop. Stop/start after source changes; reuse intentionally keeps the existing running build. Restart empties the active set; seed again to reactivate examples (saved data survives).

Adopting the lifecycle schema (v2): stop the service, then delete only that home's `rook.sqlite`, `rook.sqlite-wal`, and `rook.sqlite-shm` if present — this deletes saved database artifacts, so preserve anything important first. Reload the observer (rebuild, then `chrome://extensions` reload) and reseed. Startup never deletes databases; a v1 database fails with reset guidance. After changing observer sources, rebuild and reload the extension; after changing extension options, the next alarm/startup picks them up.

Logs: `ROOK_HOME/logs/service.log` (rotating Pino); `logs/launcher.log` (startup failures only for managed runs). Browser DevTools Console: `rook.client` operation/outcome/status/requestId; correlate `grep '<requestId>' "$ROOK_HOME/logs/service.log"`. Native browser network diagnostics may also appear. Application polling logs record only first failure and recovery, never payloads or URLs.

Ownership record: `ROOK_HOME/run/instance.json` (private token, PID, canonical home, port, checkout). Never copy it across instances. Dead PIDs are recovered; live mismatches are refused. If a script crashes leaving `run/lock`, confirm that script has exited before removing **only that lock** and retrying. Startup refuses occupied ports and prints the log location on failure. Seed guards are accident prevention, not a sandbox against same-user malicious processes.
