# Chrome observer

Unpacked Manifest V3 extension for focused HTML web tabs. Builds with Node >=24:

```sh
cd observers/chrome
npm ci
npm run build
npm test
npm run typecheck
```

Install: open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select `observers/chrome/` (the directory containing `manifest.json`). Rebuild then reload the extension after source changes. Open **Details → Extension options** to set the isolated Rook service port (default 7665), activation dwell (0 seconds), attention threshold (10 seconds), credential mode (on), capability cache TTL (one day), and denylist. Start the service separately; do not use the default production home/port for demos. The options page reports service unavailability after a failed call.

The extension requests `<all_urls>` because published `llms.txt` files can occur at *any* origin and at any path level, including behind the user's login. Chrome's **This can read and change site data** per-site access controls govern the host permission; they are independent of the extension's own denylist. Either can prevent discovery. The background worker probes each path level, with credentials included by default. Turn credentials off for public-only discovery or add sensitive sites to the denylist. Only text documents returned directly from `llms.txt` count; redirects, HTML, and errors do not. No page text or selections are read. The service's own loopback origin, non-HTML/failed page loads, non-web pages, and incognito are excluded. New page loads require a successful main-frame response before observation; an already-open tab after an extension reload must navigate/reload first. The permission `webRequest` reads main-frame response status and MIME only; it does not modify requests.

Pages viewed for less than the attention threshold deactivate on leaving; pages viewed longer stay active until service restart or explicit deactivation. Long-viewed sites can accumulate during a browsing session. Chrome quitting or session-storage loss can leave service presence active until service restart. Capability hits/misses and presence are kept in `chrome.storage.session`.

Diagnostics: on `chrome://extensions`, use this extension's **service worker → Inspect** link, then DevTools Console. Each line is structured JSON with operation, outcome, and (on HTTP responses) service `x-request-id`; no page URL, title, metadata, or artifact content is logged. Request IDs can be searched in `ROOK_HOME/logs/service.log`. Unreachable calls are dropped rather than queued.

Fixture for local QA (ephemeral port, test-only): `cd observers/chrome && ./node_modules/.bin/tsx tests/serve-fixture.ts`. Visit the printed URL plus `/project/no-file/doc` after setting an isolated Rook service port in extension options. The root and `/project/no-file` provide `llms.txt`; `/project` and the document do not. `/project/no-file/missing` (404) and `/project/no-file/file.pdf` must not activate, and `/html/doc` and `/redirect/doc` must not gain capabilities from their own HTML/redirecting `llms.txt` paths.
