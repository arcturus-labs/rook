# Chrome observer

Unpacked Manifest V3 extension for focused web URLs. Builds with Node >=24:

```sh
cd observers/chrome
npm ci
npm run build
npm test
npm run typecheck
```

Install: open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select `observers/chrome/` (the directory containing `manifest.json`). Rebuild then reload the extension after source changes. Open **Details → Extension options** to set the isolated Rook service port (default 7665) and the reactivation period `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60 seconds; Chrome alarms fire at most every 30 seconds, so smaller values use 30). Start the service separately; do not use the default production home/port for demos. The options page reports service unavailability after a failed call.

## Side panel

Clicking the Rook toolbar icon opens a native side panel beside the focused page in the same window (Chrome 114+; the manifest declares the `sidePanel` permission and `side_panel.default_path`). The panel hosts the existing Rook client in an iframe and reuses this observer options page in a second tab, so no client or settings logic is duplicated. The standalone options page (`chrome://extensions` → **Extension options**) is preserved.

The client iframe is pointed at the configured service (`http://127.0.0.1:<port>/rook/client/`) only while that service is reachable. When it is not, the Environments tab shows an outage card with a **Retry connection** action and a link to open settings in a tab; the **Observer settings** tab stays editable offline. Recovery re-probes on retry, on panel visibility, and when the worker's service-unreachable flag or the configured port changes, so no extension reload is needed. Narrow widths (~360px) use the client's existing narrow-media rules; there is no panel-specific client fork.

The panel owns no observation, probing, or activation logic: focus changes, navigation, and panel open/close keep reporting through the background worker unchanged.

Real-browser panel QA (isolated home/port only; never `~/.rook` or port `7665`):

```sh
cd observers/chrome && npm run build && cd ../..
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/seed.sh
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 observers/chrome/node_modules/.bin/tsx observers/chrome/tests/panel-qa.ts
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh stop
```

Evidence screenshots land in `$ROOK_HOME/panel-evidence/`. Playwright's bundled Chromium is used because branded Google Chrome does not surface `--load-extension` service workers under this harness; the Side Panel API surface is identical.

The extension requests `<all_urls>` because published `llms.txt` files can occur at *any* origin and at any path level, including behind the user's login. Chrome's **This can read and change site data** per-site access controls govern discovery: denied sites are skipped without probing. The background worker probes each permitted hierarchy level concurrently with credentials included, and each level reports once after its own probe finishes: the focused leaf always reports, ancestors only when discovery finds content there. One slow or failing ancestor never blocks another level. Started probes finish and report even after focus changes; a new focus starts its own independent observation with no cancellation or reconciliation. Only text documents returned directly from `llms.txt` count; redirects, HTML, and errors do not. No page text or selections are read. The exact configured service origin (http 127.0.0.1 plus its port), failed page loads, non-web pages, and incognito are excluded. Successful text, PDF, and HTML URLs all activate even without a capability; cached and in-page navigations without a main-frame response activate when Chrome reports completion. `web:` IDs omit the scheme; HTTP and HTTPS share an identity. The permission `webRequest` reads main-frame response status to reject known failures; it does not modify requests.

Ordinary presence observation keeps no history: no retained visit memberships, reference counts, dwell or attention timers, discovery cache, or startup presence reconciliation. Every `OBSERVER_REACTIVATE_PERIOD_SECONDS`, a wake-capable Chrome alarm re-queries the actual focused tab and observes that hierarchy again; worker startup does the same. Previously viewed pages are never replayed. Active presence expires server-side after `ENVIRONMENT_ACTIVATION_TTL_SECONDS` without a new report. Leaving a page carries no deactivation signal; conversational relevance is an agent concern, not observer presence.

Diagnostics: on `chrome://extensions`, use this extension's **service worker → Inspect** link, then DevTools Console. Each line is structured JSON with operation, outcome, and (on HTTP responses) service `x-request-id`; no page URL, title, metadata, or artifact content is logged. Request IDs can be searched in `ROOK_HOME/logs/service.log`. Unreachable calls are dropped rather than queued.

Fixture for local QA (ephemeral port, test-only): `cd observers/chrome && ./node_modules/.bin/tsx tests/serve-fixture.ts`. Visit the printed URL plus `/project/no-file/doc` after setting an isolated Rook service port in extension options. The root and `/project/no-file` provide `llms.txt`; `/project` and the document do not. `/project/no-file/missing` (404) must not activate; `/project/no-file/notes.txt` must activate, and `/html/doc` and `/redirect/doc` must not gain capabilities from their own HTML/redirecting `llms.txt` paths.

## WebMCP

See [Chrome setup and checks](SETUP.md) for branded Chrome, local access permission, production verification and the reusable diagnostic scripts.

Build before tests: the browser tests load `dist/worker.js`. Launch an isolated Chrome profile with `--enable-features=WebMCP`, then load this unpacked extension via `chrome://extensions` and configure its nonproduction service port. Version alone is insufficient. Without native support, the fixture's in-page library polyfill is invisible to the isolated observer; ordinary llms.txt observation still works.

The `scripting` permission injects a page-lived isolated script into one eligible owner tab/document per normalized URL. It discovers only top-level native tools, maintains the raw bundle, holds SSE, executes RegisteredTool objects and POSTs results. Duplicates keep normal observation but no connection. Closing/navigating the owner transfers to an eligible duplicate. Session storage retains ownership across worker suspension, not presence/history.

Service restart/disconnect triggers bounded jittered reconnection with a heartbeat watchdog. It never retries tool actions. Suspended/discarded pages cannot guarantee availability; timeout/disconnect may follow an already-executed side effect. Only successful calls refresh presence; definition changes and heartbeats do not. Inspect the owner's DevTools console for `webmcp.connection` disconnect/reconnect/downtime metrics; worker console records ownership failures. No definitions, arguments, results or credentials are logged.

See [the fixture](../../dev/fixture-site/README.md) for a no-seed Chrome → Rook → Pi walkthrough. Public-site compatibility is exploratory and not a substitute for the native fixture proof.
