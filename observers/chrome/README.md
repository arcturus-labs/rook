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

The extension requests `<all_urls>` because published `llms.txt` files can occur at *any* origin and at any path level, including behind the user's login. Chrome's **This can read and change site data** per-site access controls govern discovery: denied sites are skipped without probing. The background worker probes each permitted hierarchy level concurrently with credentials included, and each level reports once after its own probe finishes: the focused leaf always reports, ancestors only when discovery finds content there. One slow or failing ancestor never blocks another level. Started probes finish and report even after focus changes; a new focus starts its own independent observation with no cancellation or reconciliation. Only text documents returned directly from `llms.txt` count; redirects, HTML, and errors do not. No page text or selections are read. The exact configured service origin (http 127.0.0.1 plus its port), failed page loads, non-web pages, and incognito are excluded. Successful text, PDF, and HTML URLs all activate even without a capability; cached and in-page navigations without a main-frame response activate when Chrome reports completion. `web:` IDs omit the scheme; HTTP and HTTPS share an identity. The permission `webRequest` reads main-frame response status to reject known failures; it does not modify requests.

The observer keeps no history: no retained visit memberships, reference counts, dwell or attention timers, discovery cache, or startup presence reconciliation. Every `OBSERVER_REACTIVATE_PERIOD_SECONDS`, a wake-capable Chrome alarm re-queries the actual focused tab and observes that hierarchy again; worker startup does the same. Previously viewed pages are never replayed. Active presence expires server-side after `ENVIRONMENT_ACTIVATION_TTL_SECONDS` without a new report. Leaving a page carries no deactivation signal; conversational relevance is an agent concern, not observer presence.

Diagnostics: on `chrome://extensions`, use this extension's **service worker → Inspect** link, then DevTools Console. Each line is structured JSON with operation, outcome, and (on HTTP responses) service `x-request-id`; no page URL, title, metadata, or artifact content is logged. Request IDs can be searched in `ROOK_HOME/logs/service.log`. Unreachable calls are dropped rather than queued.

Fixture for local QA (ephemeral port, test-only): `cd observers/chrome && ./node_modules/.bin/tsx tests/serve-fixture.ts`. Visit the printed URL plus `/project/no-file/doc` after setting an isolated Rook service port in extension options. The root and `/project/no-file` provide `llms.txt`; `/project` and the document do not. `/project/no-file/missing` (404) must not activate; `/project/no-file/notes.txt` must activate, and `/html/doc` and `/redirect/doc` must not gain capabilities from their own HTML/redirecting `llms.txt` paths.
