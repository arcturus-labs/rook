# Rook

Local environment service and read-only environment explorer. Node >=24 required.

```sh
scripts/run.sh
open http://127.0.0.1:7665/rook/client/
scripts/run.sh stop
```

This uses the defaults: `~/.rook` and port `7665`. Tests and demos should use an isolated home and a nonproduction port instead.

## Database upgrades

The service uses SQLite schema v3. Existing v2 databases upgrade transactionally to add raw WebMCP bundles, preserving all saved artifacts, personal content and lifecycle bookkeeping; do not reset v2 data. Failed upgrades roll back. Schema v1 and unknown versions remain unsupported; startup never deletes database files. See [storage compatibility](ARCHITECTURE/environment-service.md#behavior) before changing an existing home.

WebMCP bundle ingestion, generated skills and POST/PUT updates are implemented in the backend. Browser discovery, tool invocation and client WebMCP views remain future work.

## Chrome observer

The Chrome extension reports the websites you visit to the service, along with any `llms.txt` capabilities it finds. Build it, then load it unpacked:

```sh
cd observers/chrome
npm ci
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Choose **Load unpacked** and select the `observers/chrome/` directory — the one containing `manifest.json`.
3. Open **Details → Extension options** and set **Rook service port** to match the service you are running. The default, `7665`, matches the production default above; a demo on another port needs that port here instead.
4. Start the service if it is not already running, then browse. Visited pages appear at <http://127.0.0.1:7665/rook/client/>.

After changing extension source, run `npm run build` again and click **Reload** on the extension card; an already-open tab needs a reload before it is observed.

The extension requests access to all sites, because an `llms.txt` can live at any origin and any path depth. Chrome's own per-site **This can read and change site data** control governs where it looks, and denied sites are skipped silently. It reads no page text or selections.

See the [Chrome observer README](observers/chrome/README.md) for options, diagnostics, the local test fixture, and the full behavior description.

[Scripts](scripts/README.md) · [Product](PRODUCT/README.md) · [Architecture](ARCHITECTURE/README.md)

Checks: `cd service && npm ci && npm test && npm run typecheck && npm run build`;
`cd client && npm ci && npm run typecheck && npm run build`.
Browser QA: `cd client && npx playwright install chromium`, then root `scripts/qa.sh`.
Use isolated homes and nonproduction ports for all tests/demos. Production defaults are `~/.rook`, port `7665`.
