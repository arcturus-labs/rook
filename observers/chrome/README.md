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

The extension requests `<all_urls>` because published capability files can occur at *any* origin and at any path level, including behind the user's login. Chrome's **This can read and change site data** per-site access controls govern discovery: denied sites are skipped without probing. The background worker probes each permitted hierarchy level concurrently with credentials included, and each level reports once after its own probes finish: the focused leaf always reports, ancestors only when discovery finds content there. One slow or failing ancestor never blocks another level. Started probes finish and report even after focus changes; a new focus starts its own independent observation with no cancellation or reconciliation. Only text documents returned directly from `llms.txt` count; redirects, HTML, and errors do not. No page text or selections are read. The exact configured service origin (http 127.0.0.1 plus its port), failed page loads, non-web pages, and incognito are excluded. Successful text, PDF, and HTML URLs all activate even without a capability; cached and in-page navigations without a main-frame response activate when Chrome reports completion. `web:` IDs omit the scheme; HTTP and HTTPS share an identity. The permission `webRequest` reads main-frame response status to reject known failures; it does not modify requests.

Ordinary presence observation keeps no history: no retained visit memberships, reference counts, dwell or attention timers, discovery cache, or startup presence reconciliation. Every `OBSERVER_REACTIVATE_PERIOD_SECONDS`, a wake-capable Chrome alarm re-queries the actual focused tab and observes that hierarchy again; worker startup does the same. Previously viewed pages are never replayed. Server-side, a page counts as active while its latest report is inside `ENVIRONMENT_ACTIVATION_TTL_SECONDS`; nothing is expired or deleted when it falls outside. Leaving a page carries no deactivation signal; conversational relevance is an agent concern, not observer presence.

Diagnostics: on `chrome://extensions`, use this extension's **service worker → Inspect** link, then DevTools Console. Each line is structured JSON with operation, outcome, and (on HTTP responses) service `x-request-id`; no page URL, title, metadata, or artifact content is logged. Request IDs can be searched in `ROOK_HOME/logs/service.log`. Unreachable calls are dropped rather than queued.

## Well-known agent skills

`llms.txt` and well-known agent skills are separate probe modules (`src/llms-txt.ts`, `src/agent-skills.ts`) under one shared hierarchy traversal in `src/discovery.ts`; a failing module never discards the other's results. Each level is probed at `<level>/.well-known/agent-skills/index.json`, recognizing only the exact v0.2.0 discovery schema. `skill-md` and `archive` (`.tar.gz`, `.zip`) entries are downloaded, verified and reported as ordinary skill capabilities on the level that published them; an archive skill carries every published file with its path.

Each artifact's raw bytes are hashed with SHA-256 and compared to the index's required digest **before** decoding, decompression or parsing; a missing, malformed or mismatching digest drops that entry. A matching digest means the bytes are intact, not that the instructions are approved, and nothing discovered is executed. The decoded document must be strict UTF-8 whose frontmatter name is valid and matches the index name. Archives are unpacked by bundled code (`src/archive*.ts`: `DecompressionStream` plus small tar and ZIP readers; no dependency, permission or CSP change) and treated as all-or-nothing text: unsafe or colliding paths, links, devices, binary or non-UTF-8 files, a missing root `SKILL.md`, a name mismatch, or anything over the size/ratio/count bounds drops that whole skill. Scripts are stored as inert text and never executed. One bad entry never affects other skills, `llms.txt`, or the leaf report.

Entry URLs resolve against the index URL. Non-`http(s)` schemes, embedded credentials, an HTTPS index pointing at plain HTTP, and the configured Rook service origin are refused; a cross-origin artifact needs its own Chrome host grant and is fetched with credentials omitted. Per level: at most 200 listed entries scanned, 20 skills taken (10 archives), 256 KiB index; single-file skills 64 KiB each and 256 KiB total; archives 512 KiB compressed, 512 KiB unpacked per skill, 640 KiB unpacked in total, 256 files of 256 KiB at most, 20× expansion; four concurrent downloads, two extractions at once across levels, and a 10-second budget. See [external observers](../../ARCHITECTURE/external-observers.md#well-known-agent-skills).

Stub site for local QA and demos (ephemeral port, test-only; `tests/stub-site.ts` is the single definition behind the browser fixture, product QA and `scripts/stub-site.sh`): `cd observers/chrome && ./node_modules/.bin/tsx tests/serve-fixture.ts [port]`, or from the repository root `STUB_SITE_PORT=<port> scripts/stub-site.sh` with an isolated `ROOK_HOME` (see [scripts](../../scripts/README.md)). Visit the printed URL plus `/project/no-file/doc` or `/docs/guide` after setting an isolated Rook service port in extension options. The root and `/project/no-file` and `/docs` provide `llms.txt`; `/project` and the document do not. `/project/no-file/missing` (404) must not activate; `/project/no-file/notes.txt` must activate, and `/html/doc` and `/redirect/doc` must not gain capabilities from their own HTML/redirecting `llms.txt` paths. The root index publishes a single-file `root-skill`, a four-file `tar-skill` (`SKILL.md`, `references/`, `scripts/`, `assets/`), a deliberately bad-digest `tampered-skill`, and seven correctly digested archives that must all be excluded (`bad-traversal`, `bad-symlink`, `bad-binary`, `bad-bomb`, `bad-collision`, `bad-unsupported` and the HTML-typed `bad-wrongtype`); `/project/no-file` publishes `project-skill` (path-absolute URL) and a three-file ZIP `zip-skill`; `/docs` publishes a two-file `docs-guide` archive. Expect the valid skills on their levels and none of the excluded ones anywhere.

Opt-in live smoke (network, never part of `npm test` or `scripts/qa.sh`): with an isolated service running, `ROOK_HOME=<isolated> ROOK_PORT=<nonproduction> npx tsx tests/smoke-evilmartians.ts [site-url ...]` visits real publishers (default `https://evilmartians.com/`; `https://developers.cloudflare.com/` also works), prints how many skills and files were activated, and saves a screenshot of a multi-file skill. An offline or changed public site is reported as an infrastructure result, not a failure.

## Injectable WebMCP packages

When Rook's activation response lists `injections` for the focused page, `src/injector.ts` runs each package in the page's main world (`chrome.scripting.executeScript`, `world: 'MAIN'`) through `src/injectable-page.ts`: the script is the body of an async function over `signal`, retried about 1, 2, 4, 8, 16 and 30 seconds with a 10-second attempt timeout and a fresh aborted-on-failure `AbortController` per attempt. A page marker (`__rookInjectables`) records `installing`, `installed` or `gave_up` per package hash, so reactivation does not inject again and a reload starts over. The worker console logs `injectable.install` lines (package and store names only) when the attempts end. The injector is separate from the WebMCP relay below; the relay publishes whatever the page then registers. See [external observers](../../ARCHITECTURE/external-observers.md#injectable-webmcp-packages). Real-Chromium coverage: `tests/injectable-e2e.test.ts` (native flag enabled) and `tests/injectable-polyfill-e2e.test.ts` (native flag disabled).

If the document has no `document.modelContext` of its own, each attempt first installs a bundled, pinned upstream polyfill (`vendor/webmcp-polyfill/`, generated into `src/webmcp-polyfill-source.ts`; see its `PROVENANCE.md`) before evaluating the package, so injectable packages work on ordinary Chrome without `--enable-features=WebMCP`. The fallback is never fetched at runtime, never replaces a native or page-provided context (including a partial one), and is remembered document-wide so every later package and attempt skips it. A page whose CSP forbids evaluating script text reports `unsupported` for both the fallback and the package, same as a page with no WebMCP support at all.

## WebMCP

See [Chrome setup and checks](SETUP.md) for branded Chrome, local access permission, production verification and the reusable diagnostic scripts.

Build before tests: the browser tests load `dist/worker.js`. Launch an isolated Chrome profile with `--enable-features=WebMCP`, then load this unpacked extension via `chrome://extensions` and configure its nonproduction service port. Version alone is insufficient. Without native support, page-provided polyfills are consumed through a main-world bridge; no vendor marker is required. This observer does not install a polyfill.

The `scripting` permission injects a page-lived isolated script into one eligible owner tab/document per normalized URL. It discovers top-level native or page-polyfilled tools and retains exact Tool objects. Each toolchange conservatively renews opaque registration IDs and sends a revision-fenced diff to the ephemeral service catalog. Generated skill templates require registration_id; stale invocations fail rather than redirect to a same-name replacement. Closing/disconnecting removes the generated skill and live UI capability; WebMCP never enters SQLite or activation payloads. The background worker owns all loopback requests, including incoming SSE, and forwards events over a document-bound runtime Port. The document makes no Rook network requests and needs no website local/loopback access grant; extension site access remains required. Port pings every five seconds keep MV3 active while the document can run; worker termination or a frozen/discarded document can disconnect transport and trigger fresh registration without replay. Duplicates keep normal observation but no connection. Closing/navigating the owner transfers to an eligible duplicate. Session storage retains ownership across worker suspension, not presence/history.

Service restart/disconnect triggers bounded jittered reconnection with a heartbeat watchdog. It never retries tool actions. Suspended/discarded pages cannot guarantee availability; timeout/disconnect may follow an already-executed side effect. Only successful calls refresh presence; definition changes and heartbeats do not. Inspect the owner's DevTools console for `webmcp.connection` disconnect/reconnect/downtime metrics; worker console records ownership failures. No definitions, arguments, results or credentials are logged.

See [the fixture](../../dev/fixture-site/README.md) for a no-seed Chrome → Rook → Pi walkthrough. Public-site compatibility is exploratory and not a substitute for the native fixture proof.
