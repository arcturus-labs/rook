# Outcome: WebMCP observer refactor

Official task: [TASKS/KANBAN/webmcp-observer-refactor.md](webmcp-observer-refactor.md)
Branch: `webmcp-observer-refactor`
Base: `main` at dispatch

## Handoff context

Prior worker (Codex, run `4eee52e0-8c60-4192-ad07-2f75211c8d53`) hit its usage limit after
leaving ~25 modified files uncommitted on top of commit `3761d8a` (ephemeral in-memory
WebMCP catalog). This session inspected, validated, and committed that work
(`e1ca7b4`), then ran the independent product QA that was still outstanding.

## Commits on this branch (new in this session)

- `e1ca7b4` — WebMCP: native Tool API, polyfill bridge, mandatory registration_id, narrow
  polling. Covers: `tool.source` preference over `tool.window`, null-optional-field
  omission, `outputSchema` preservation, exact-registration retained handles, main-world
  polyfill bridge with document-origin-validated relay, diff-based mutation with
  revision/session fencing, gateway-side mandatory `registration_id` validated before
  dispatch (`check-chrome-webmcp.mjs` updated to pass it), client 5s polling scoped to
  `EnvironmentPage`/`WebMcpPage` only (no overlapping fetches, cancelled on
  unmount/navigation, distinguishes empty-tools from outage), and matching doc updates
  (`AGENTS.md`, `ARCHITECTURE/environment-service.md`, `ARCHITECTURE/external-observers.md`,
  `ARCHITECTURE/rook-client.md`, `PRODUCT/environments.md`, `docs/rook-setup.md`,
  `observers/chrome/README.md`, `observers/chrome/SETUP.md`). Added
  `observers/chrome/tests/webmcp-product-qa.ts`, a standalone real-browser/extension
  product journey (not part of `npm test`).

(Earlier commit `3761d8a` by the prior worker is unchanged/inherited.)

## Build/test verification

- `cd service && npm test` → 84/84 pass (two script-lifecycle tests intermittently failed
  once on an unrelated concurrent-`npm`-process race — `ENOTEMPTY` on
  `node_modules/undici-types` and a transient missing `.bin/tsx` — and passed cleanly on
  rerun with no code changes; not related to this task).
- `cd service && npm run typecheck` → clean.
- `cd service && npm run build` → clean.
- `cd client && npm run typecheck` → clean.
- `cd client && npm run build` → clean (one pre-existing upstream `react-router` "use
  client" directive warning, not from this change).
- `cd observers/chrome && npm test` → 138/138 pass.
- `cd observers/chrome && npm run typecheck` → clean.
- `cd observers/chrome && npm run build` → clean.

## Independent product QA (real service + real Chromium + unpacked extension)

Ran `observers/chrome/tests/webmcp-product-qa.ts` directly with `npx tsx` (not through
`npm test`), using an isolated `ROOK_HOME` under `IGNORED/webmcp-qa/<mode>`
and port `17765` (never 7665 or a production home). Three modes, each a fresh
`chromium.launchPersistentContext` with the unpacked extension loaded:

1. **`native`** (`--enable-features=WebMCP`, real `document.modelContext`):
   - empty → late `registerTool` → `fixture_tool` discovered with a string
     `registration_id`
   - generated `SKILL.md` curl template invoked via `/bin/sh`, relayed through the
     extension to the live page, visibly changed `document.title`
   - same-name re-registration issued a new `registration_id`; calling the **old**
     handle returned HTTP 404 and had no page effect; the **new** handle returned 200
   - during the mutation, `last_activated_at` in SQLite was unchanged (no presence bump)
     and `SELECT count(*) FROM artifacts WHERE type='webmcp'` was 0 (no DB persistence)
   - aborting the registration (final tool removal) deleted the generated `SKILL.md`
     file and the client WebMCP detail page showed "No connected WebMCP tools"
   - re-registering after empty was rediscovered and newly callable
   - closing the page removed the capability/files; restarting the service
     (`buildApp` + `listen` again) still showed no live WebMCP capability, no
     page-origin request ever hit `/rook/*` from the site document, and extension
     console diagnostics never contained the (stale) `registration_id` value
   - Evidence: `IGNORED/webmcp-qa/native/evidence.json`,
     `live-tools.png`, `removed-tools.png`

2. **`polyfill`** (no native flag; `page.addInitScript` loads
   `.worktrees/injectable-webmcp-polyfill/observers/chrome/vendor/webmcp-polyfill/polyfill.js`
   before navigation, exercising the Rook main-world bridge against a page-provided
   `document.modelContext`): identical journey and identical outcomes to `native`.
   Evidence: `IGNORED/webmcp-qa/polyfill/evidence.json` and screenshots.

3. **`combined`** (compatibility check against the sibling
   `.worktrees/injectable-webmcp-polyfill` work — read-only, no files in that worktree
   were edited): extension built with `injector.js`/`injectable-page.js`/
   `webmcp-polyfill-source.js` copied in from that worktree's `dist/`, plus a demo
   artifact store registering a store-injected tool via `document.modelContext`.
   Identical journey and outcomes, confirming this refactor and the sibling injector
   fallback work together. Evidence:
   `IGNORED/webmcp-qa/combined/evidence.json` and screenshots.

All three runs independently confirmed every required journey: native + polyfilled
discovery with `registration_id`, add/remove/final-removal/re-add, generated-skill HTTP
invocation, same-name-replacement stale-handle rejection (404, no replay), no SQLite
WebMCP persistence, no presence refresh from tool mutations, close/navigate/restart
cleanup and resync, and client list/detail consistency (via the `/rook/client/...`
WebMCP detail page screenshots).

## Scope check against brainstorm/todos

- Multi-tab, MCP server exposure, and host tail notices were explicitly out of scope and
  were not touched.
- Injectable polyfill *installation* (the injector/vendor polyfill itself) remained owned
  by the sibling worktree; this session only consumed its build output read-only for the
  `combined` compatibility check.
- No SQLite writes/reads for WebMCP; `legacy SQLite webmcp rows ... purged at startup`
  test (inherited from `3761d8a`) and the live `artifacts` count-zero assertion in the QA
  script both confirm this.
- `activate` no longer accepts a `webmcp` capability (service test:
  "activation no longer accepts a webmcp capability", passing).

## Residual risks / open items

- The one service-test flake (`ENOTEMPTY` / missing `tsx` binary) was environmental
  (concurrent npm process touching `node_modules` mid-run) and did not recur on rerun;
  worth a note to the orchestrator but not a code defect.
- QA was run manually via `npx tsx tests/webmcp-product-qa.ts` rather than wired into any
  `npm run qa`-style script; it is intentionally standalone (per its header comment,
  "not a test harness") since it drives real Chromium against a real service rather than
  being a CI-safe unit/integration test. Orchestrator may want to decide whether this
  should be referenced from `scripts/README.md` or similar for future reruns.
- No merge/push/archive was performed; branch `webmcp-observer-refactor` is left for
  orchestrator review/integration as instructed.

## Repro commands (isolated, nonproduction)

```sh
cd observers/chrome
npm run build
WEBMCP_QA_MODE=native npx tsx tests/webmcp-product-qa.ts
WEBMCP_QA_MODE=polyfill npx tsx tests/webmcp-product-qa.ts
WEBMCP_QA_MODE=combined npx tsx tests/webmcp-product-qa.ts
```

## Post-merge verification (orchestrator, on `main`)

Both this branch and `injectable-webmcp-polyfill` were merged locally (not pushed) and the worktrees removed. Independent reruns on merged `main`:

- `service`: `npm test` 84/84, `npm run typecheck` clean. `observers/chrome`: `npm run build` clean, `npm test` 148/148 (138 here plus the injector fallback's tests), typecheck clean. `client`: typecheck clean.
- `cd observers/chrome && WEBMCP_QA_MODE=<mode> npx tsx tests/webmcp-product-qa.ts` passed for `native`, `polyfill` and `combined` with exit code 0. The script previously read the polyfill and injector build from the sibling worktree; it now uses the in-tree `observers/chrome/vendor/webmcp-polyfill/polyfill.js` and the normal build, so it runs from `main`. Evidence (gitignored) is written to the repository-root `IGNORED/webmcp-qa/<mode>/`.
- Not wired into `npm test` or `scripts/qa.sh`; run it by hand after `npm run build` in `observers/chrome` and `client` (it serves `client/dist`).

