# Development fixture site

Separate from Chrome's test fixtures. Node >=24, no dependencies.

```sh
node dev/fixture-site/server.mjs          # http://127.0.0.1:17666
node dev/fixture-site/server.mjs 0        # random available port, printed on stdout
node --test dev/fixture-site/server.test.mjs
```

Binds loopback only; Ctrl-C or SIGTERM shuts it down. An occupied port fails rather than reusing another process.

| Route | Response / use |
|---|---|
| `/` | Browsable HTML page, for Chrome observation and active-environment discovery. |
| `/llms.txt` | Direct 200 `text/plain`; fictional Fixture API version `v9.3.1-quokka` and documented `GET /api/quokka-status`. Tests capability discovery and known-path reads. |
| Anything else | Plain-text 404. The documented API endpoint is not implemented. |

## Manual Chrome → Rook → Pi check

From repository root, start an isolated service (never normal `~/.rook` or port 7665):

```sh
export ROOK_HOME="$PWD/.rook-demo/pi-plugin-1" ROOK_PORT=17665
scripts/run.sh
node dev/fixture-site/server.mjs
```

1. In a separate QA Chrome profile, load the built unpacked observer from `observers/chrome/` (see its README). Configure its service port to **17665** and grant access to the fixture origin. Do not change your normal browser profile.
2. Browse `http://127.0.0.1:17666/`, wait for observation, and confirm `web:127.0.0.1:17666` in `curl -sS http://127.0.0.1:17665/rook/environments`. Do not seed: this check requires the observer.
3. Start a fresh Pi session with the same exported home/port: `pi -e "$PWD/plugins/pi"`. Ask: “what version of the Fixture API does this site document?”
4. Expect `v9.3.1-quokka`, with actual tool calls loading the Rook skill, GET listing active environments, and reading the returned llms.txt path. Record the transcript; verify no directory enumeration or presence-changing calls. `/skill:rook` separately checks explicit skill loading.
5. As a separate deliberate permission test, `ls "$ROOK_HOME/capabilities"` and `ls "$ROOK_HOME/reminders"` must fail. An API-returned full file path must still be readable.
6. Stop only these owned processes: Ctrl-C the fixture, then `scripts/run.sh stop` with the same home/port. For disposable-home deletion only, restore owner read on the two materialized root directories first. Never change production permissions.

Automated response tests validate HTTP fixture behavior only, not the browser/agent walkthrough. The service and plugin component tests likewise do not establish a real agent's tool choices.
