# Outcome: Injectable WebMCP — 1

Task: [injectable-webmcp-1](./injectable-webmcp-1.md)  
Completed: 2026-11-11  
Worker: Sonnet 5.5 (medium thinking) continuing an Opus 5 start that was paused at the user's request; orchestrated from the main checkout.

## Result

Rook can inject a WebMCP package held in a filesystem artifact store into a matching page. The existing Chrome relay publishes whatever the page then exposes and Rook generates the agent-facing skill from it, so a failed injection publishes nothing. The injector never sends tool definitions to Rook.

- **Service:** `ARTIFACT_STORES` setting (YAML list, or comma-separated in env/`.env`; absolute, `~/` or `file://` entries; default is the repo's `demo-artifact-store` plus `ROOK_HOME/artifact-store`; a supplied list replaces the default). A gitignore-style matcher over the whole environment id. A store reader that reads from disk on every activation and skips bad entries with one warning. `POST`/`PUT /rook/environments/activate` always answer `200 {"injections":[...]}`; every former `204` caller (service tests, client spec, Mac observer, scripts, docs) is updated, with no compatibility code.
- **Chrome observer:** `injector.ts` and `injectable-page.ts`, separate from the WebMCP relay. Page marker `__rookInjectables` records `installing`/`installed`/`gave_up` per package hash, so reactivation does not re-inject and a reload does. Exponential backoff at about 1, 2, 4, 8, 16 and 30 seconds, 10-second attempt timeout, a fresh `AbortController` per attempt aborted before retry. Logs use operation `injectable.install`.
- **Demo store:** `demo-artifact-store/` with a reworked, `chimera_`-prefixed copy of the Chimera package, plus a minimal `example-com` package added during the user's direct session with the worker (see limitations).
- **Docs:** `ARCHITECTURE/`, `PRODUCT/`, `docs/rook-setup.md`, `scripts/README.md`, `observers/chrome/README.md`; the WebMCP specification is linked.
- **One addition beyond the plan:** after a package installs, the injector asks the relay to refresh; otherwise the relay did not see the new tools until its next refresh.

## Decisions and artifacts

- [brainstorm](./brainstorm.md) holds every decision; [todos](./todos.md) the plan and the walkthrough handoff.
- The relay is the single writer of tool definitions. WebMCP spec findings: one tool map per document, `registerTool` appends one tool at a time and rejects a duplicate name with `InvalidStateError`, no `provideContext`.
- Deferred to their own cards: [authoring](../../KANBAN/webmcp-authoring-1.md), [source labeling](../../KANBAN/artifact-source-labeling-1.md), [log visibility in the UI](../../KANBAN/log-visibility-ui-1.md), [most-recently-focused owner](../../KANBAN/webmcp-owner-most-recent-focus-1.md) (fast-follow), [userscripts fallback](../../KANBAN/injectable-userscripts-fallback-1.md). Concurrent use of two identical pages is in `BACKLOG/external-observers.md`.

## Validation and independent QA

- **Tests/checks, re-run by the orchestrator on merged `main`:** service `npm test` 85/85, typecheck and build clean; Chrome observer 134/134 (including the real-Chromium injection test), typecheck clean; client typecheck and build clean. The worker also reported Mac observer 31 Swift tests and `scripts/qa.sh` 22 passing; those were not re-run after the merge.
- **Automated QA by the worker:** real Chromium with `--enable-features=WebMCP`, the built extension, isolated homes and ports. Live Chimera installed on the second attempt; `chimera_get_overview` and `chimera_get_voice_state` answered through `/rook/webmcp/call-tool`. A page-native tool kept working beside an injected one; a colliding name failed with `script_error` and ended in `gave_up`; a broken package retried then gave up and published nothing; reactivation skipped; a reload installed again; invalid, unknown-type and missing-script store entries each logged a warning with no script text.
- **User-attended walkthrough:** the orchestrator started an isolated service (port 17665) with a scripted Chromium and the extension. The user saw injection on Chimera, tools listed in the client, and an agent using them through Rook, then approved integration.
- **Limitations:**
  - **Chimera's `speak` no longer works.** The vendored adapter is stale against the redeployed site: `speak` fails with `APP_BRIDGE_UNAVAILABLE: Native speech controls changed.`. The logic is identical to the original prototype, so this is site drift, not the injection. Updating the package belongs to authoring. The `example-com` package exists so injection can be exercised end to end on a stable page.
  - **Strict CSP.** Evaluating script text is refused on pages without `unsafe-eval`: the injector logs `unsupported`, gives up after about a minute and leaves the page untouched. Follow-up card above.
  - **Retry logs** appear together when the retry loop ends, not live.
  - **Deep path:** the live Chimera site returns 404 for sub-paths, so `**` matching was shown on a local page and in unit/HTTP tests only.
  - **Build state:** the extension loads from the git-ignored `observers/chrome/dist/`. After merging, rebuild (`cd observers/chrome && npm run build`) and reload the extension; a stale `dist/` made the e2e test fail on `main` until rebuilt.

## Hands-on walkthrough

- Setup/start (isolated; never `~/.rook` or port 7665):
  ```sh
  cd /Users/johnberryman/projects/github/arcturus-labs/rook
  (cd observers/chrome && npm ci && npm run build)
  export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
  scripts/run.sh
  ```
  Launch Chromium with `--enable-features=WebMCP` and the extension (see the `show-me` skill), set the extension's service port to 17665, and open https://example.com/ or https://chimera-vocal-synth.vercel.app/.
- Try it: in the extension's service-worker console look for `injectable.install` `installed`; open `http://127.0.0.1:17665/rook/client/` and the environment's `webmcp` capability; call a tool, for example `example_get_text`:
  ```sh
  curl -s -XPOST http://127.0.0.1:17665/rook/webmcp/call-tool -H 'content-type: application/json' \
    -d '{"environment_id":"web:example.com","tool_name":"example_get_text","args":{}}'
  ```
  Use `127.0.0.1`, not `localhost`: other Host headers are refused. Point `ARTIFACT_STORES` at a temporary store with a throwing `tools.js` to watch retries and `gave_up`.
- Inspect/stop: `ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665 scripts/run.sh stop`, close the browser, remove `.rook-demo`.

## Integration

- Branch/commit/merge: `injectable-webmcp-1` merged into local `main` with a merge commit; no conflicts. Nothing pushed.
- Cleanup: the demo service and scripted browser were stopped, the worktree and branch removed, and the task archived under `TASKS/COMPLETE/`.
