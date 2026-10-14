# Development fixture site

Separate from Chrome's test fixtures. Node >=24. This directory builds a small React app that exposes WebMCP tools via [`webmcp-react`](https://www.npmjs.com/package/webmcp-react) (pinned `1.2.1`), and a loopback static server for it.

```sh
cd dev/fixture-site
npm ci            # pinned dependencies (package-lock.json)
npm run build     # typecheck + vite build into dist/
npm test          # server routing tests (no browser needed)
npm run typecheck

node server.mjs          # http://127.0.0.1:17666 (serves dist/)
node server.mjs 0        # random available port, printed on stdout
```

Binds loopback only; Ctrl-C or SIGTERM shuts it down. An occupied port fails rather than reusing another process.

## WebMCP tools

Registered natively on `document.modelContext` when Chrome is launched with the WebMCP local-development flag:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --user-data-dir=/tmp/rook-webmcp-profile --enable-features=WebMCP
```

Chrome's WebMCP support is an Origin Trial; the flag is required for local development. Without it, `webmcp-react` falls back to an in-page polyfill that is **not** visible to an isolated-world content script, so the Rook observer correctly reports no tools. The page header shows the live status (`WebMCP: native / polyfill / absent`).

| Tool | Shape | Purpose |
| --- | --- | --- |
| `query_fixture` | required `query` (string), optional `limit` (number) | Read-only catalog query; returns text `content` plus `structuredContent` `{query, total, items}`. |
| `set_status` | required `status` (string), optional `color` (string) | Mutates the visible status banner (agent-directed UI change); returns text `content` plus `structuredContent` `{previous, current, color}`. |
| `fail_deliberately` | no input | Returns a structured `isError: true` result with text `content` and `structuredContent` (`{reason}`; no `code`, hence HTTP 500 on invocation); proves error-as-result. |
| `dynamic_echo` | required `text` (string) | Registered only while the dynamic-tool toggle is on; unchecking removes it. Returns text `content` plus `structuredContent` `{echoed}`. |

Result shapes follow WebMCP's rough `content`/`structuredContent` conventions; Rook treats a result whose shape it cannot recognize as an error as a successful execution, not a transport failure.

| Route | Response / use |
|---|---|
| `/` | Built React fixture (WebMCP tools + status banner, query results, error result, dynamic toggle). |
| `/assets/*` | Built JS/CSS bundle. |
| `/llms.txt` | Direct 200 `text/plain`; fictional Fixture API version `v9.3.1-quokka` and documented `GET /api/quokka-status`. Tests capability discovery and known-path reads. |
| Anything else | Plain-text 404. The documented API endpoint is not implemented. |

## Manual Chrome → Rook → Pi check

From repository root, start an isolated service (never normal `~/.rook` or port 7665):

```sh
export ROOK_HOME="$PWD/.rook-demo/pi-plugin-1" ROOK_PORT=17665
scripts/run.sh
node dev/fixture-site/server.mjs
```

1. In a separate QA Chrome profile launched with `--enable-features=WebMCP`, load the built unpacked observer from `observers/chrome/` (see its README). Configure its service port to **17665** and grant access to the fixture origin. Do not change your normal browser profile.
2. Browse `http://127.0.0.1:17666/`, wait for observation, and confirm `web:127.0.0.1:17666` in `curl -sS http://127.0.0.1:17665/rook/environments`. Do not seed: this check requires the observer.
3. Start a fresh Pi session with the same exported home/port: `pi -e "$PWD/plugins/pi"`. Ask the agent to query the fixture and change the status banner; confirm the banner changes on screen and the agent receives structured results.
4. As a separate deliberate permission test, `ls "$ROOK_HOME/capabilities"` and `ls "$ROOK_HOME/reminders"` must fail. An API-returned full file path must still be readable.
5. Stop only these owned processes: Ctrl-C the fixture, then `scripts/run.sh stop` with the same home/port. For disposable-home deletion only, restore owner read on the two materialized root directories first. Never change production permissions.

Automated response tests validate HTTP fixture behavior only, not the browser/agent walkthrough. The service and plugin component tests likewise do not establish a real agent's tool choices.
