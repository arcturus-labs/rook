# Outcome: Environment activity window

Official task: [environment-activity-window](environment-activity-window.md) (archived with this directory)
Planning and execution: [brainstorm.md](./brainstorm.md), [todos.md](./todos.md)
Branch: `environment-activity-window` (base `87fe802`), merged locally into `main`. Nothing pushed.

## What changed

Presence stopped being state. `active` is now a query over the persisted activation time.

- **Storage.** `environments.last_activation_requested_at` became `last_activated_at` with an index (`environments_activity`) for the listing query. Schema `user_version` is 5 and there is **no migration code**: every other version fails startup with the existing reset message. The v2/v3/v4 upgrade branches and `service/tests/webmcp-migration.test.ts` are gone; `service/tests/sqlite.test.ts` covers the fresh schema, its constraints, the index, reopening, and the rejection of versions 1/2/3/4/6/999.
- **Repository.** `recordActivation(id, activatedAt, sessionWindowMs)` creates the row if needed, decides the session rule (previous timestamp NULL or strictly older than the window) and records both fields in one transaction, returning whether a new session started. `activeSince(threshold)` returns rows newest first. `lastActivation`/`ids` deleted.
- **Service.** `Environments` lost its `active` Set, `collectGarbage`, and all the `wasActive` rollback bookkeeping; it takes the TTL and an injectable clock. `app.ts` lost the GC timer; `config.ts` lost `ENVIRONMENT_GC_RUN_PERIOD_SECONDS` (now an unknown YAML key). `ENVIRONMENT_ACTIVATION_TTL_SECONDS` defaults to 1800.
- **API.** `GET /rook/environments` takes `active_within_seconds` (positive whole seconds, default the TTL) and `has_artifacts` (default `false` = no filter) and returns an array of `{environment_id, last_activated_at, capabilities}`, most recently activated first. `active`/`inactive` are gone (400 as unknown keys). Detail adds `last_activated_at` (null until the first activation). Never-activated rows are never listed; detail still answers for them.
- **Behavior.** Restart restores presence for anything still inside the window. Artifact-less visits are tracked and listed. Capability use is never gated on presence: an environment far outside the window stays readable through detail and callable through WebMCP, and a successful call refreshes presence.
- **Consumers.** Rook client (array shape, server order, "No recently active environments"), Chrome observer panel probe, the shared agent skill and plugin instructions, `plugins/codex/fixture-qa.mjs`, and the Chrome observer test/QA scripts.
- **Docs.** PRODUCT (`environments.md`, `README.md`, `overview.md`, `vocabulary.md`), ARCHITECTURE (`environment-service.md`, `artifact-service.md`, `rook-client.md`, `agent-plugins.md`, `external-observers.md`), `AGENTS.md`, `scripts/README.md`, `observers/chrome/README.md`. The "persist only environments that have attached artifacts" future-behavior line and its BACKLOG twins are replaced by a deferred retention/pruning note.

## What the user must do

**Delete the real database after stopping the service.** There is no migration path from the v4 schema.

```sh
scripts/run.sh stop                 # or stop however the service is running
rm ~/.rook/rook.sqlite ~/.rook/rook.sqlite-wal ~/.rook/rook.sqlite-shm
```

Saved artifacts live in that database, so take a copy first if anything there matters. Afterwards reload the Chrome observer (rebuild, then reload at `chrome://extensions`) and reseed if wanted. `~/.rook/config/settings.yml` is untouched; if it has an uncommented `ENVIRONMENT_GC_RUN_PERIOD_SECONDS`, delete that line or startup fails on the now-unknown key.

## Test evidence

| Check | Result |
| --- | --- |
| `cd service && npm test` | 69 pass, 0 fail |
| `cd service && npm run typecheck && npm run build` | clean |
| `cd client && npm run typecheck && npm run build` | clean |
| `scripts/qa.sh` (isolated home, free port) | 22/22 Playwright tests pass |
| `cd observers/chrome && npm run typecheck && npm test` | typecheck clean; 115/117 (2 pre-existing environment failures) |
| `plugins/{claude-code,codex,pi}` tests | pass |

Pre-existing failures unrelated to this task are listed at the end of [todos.md](./todos.md): headless MV3 service workers never start on this machine (including for a test this task never touched), the installed `omp` host does not register the sibling skill (reproduced with the base-commit skill file), and `plugins/opencode` has no `@opencode/client` installed.

New service coverage: window boundary (elapsed equal to the window is active, strictly greater is not), custom/default/huge windows, `has_artifacts` true/false/omitted, recency order, artifact-less tracking, the session-count rule across the boundary, restart inside and outside the window, 400s for every removed or invalid parameter, and a WebMCP `call-tool` plus detail read outside the window followed by a refreshed timestamp and new session.

## Hands-on walkthrough (reproduces the product QA)

Isolated home and nonproduction port; never `~/.rook` or 7665.

```sh
cd <checkout>
export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17667
scripts/run.sh && scripts/seed.sh
B="http://127.0.0.1:$ROOK_PORT"

# 1. Default list: an array, most recently activated first, artifact-less rows included.
curl -s "$B/rook/environments" | python3 -m json.tool | head -20
# 2. has_artifacts=true hides environments with no capabilities.
curl -s "$B/rook/environments?has_artifacts=true"
# 3. An artifact-less visit is tracked and listed with no capabilities.
curl -s -X POST "$B/rook/environments/activate" -H 'content-type: application/json' \
  -d '{"environment_id":"web:qa-visit.example.test","metadata":{"title":"A tweet with nothing attached"}}'
# 4. Reactivating an older environment moves it to the top.
curl -s -X POST "$B/rook/environments/activate" -H 'content-type: application/json' \
  -d '{"environment_id":"web:docs.example.test"}'
# 5. A tiny window empties the list; a wide one reaches everything.
sleep 3; curl -s "$B/rook/environments?active_within_seconds=2"; curl -s "$B/rook/environments?active_within_seconds=86400"
# 6. Restart inside the window keeps presence.
scripts/run.sh stop && scripts/run.sh && curl -s "$B/rook/environments"
# 7. Restart with a one-second window: nothing listed, detail and files still fine.
scripts/run.sh stop && ENVIRONMENT_ACTIVATION_TTL_SECONDS=1 scripts/run.sh && sleep 2
curl -s "$B/rook/environments"; curl -s "$B/rook/environments/detail?environment_id=web%3Adocs.example.test"
# 8. Open http://127.0.0.1:17667/rook/client/ : rows in recency order, "No capabilities" chip,
#    and reactivating an old environment moves it to the top within one five-second poll.
scripts/run.sh stop
chmod 700 "$ROOK_HOME/capabilities" "$ROOK_HOME/reminders" && rm -rf "$ROOK_HOME"
```

Observed during this QA:

- Default list, newest first: `web:empty.example.test` (0 capabilities), `web:skills.example.test` (2), `mac:example-notes` (1), `web:docs.example.test` (2). `has_artifacts=true` returned only the three with capabilities.
- After activating `web:qa-visit.example.test` it was the top row with `caps=0`; reactivating `web:docs.example.test` moved it to the top. Its detail returned `{"capabilities":[],"reminders":[],"metadata":{"title":"A tweet with nothing attached"}}` with a `last_activated_at`.
- `?active_within_seconds=2` after a 3-second pause returned `[]`; `?active_within_seconds=86400` returned all five. Every removed or malformed parameter (`active=true`, `inactive=true`, `has_artifacts=1`, `active_within_seconds=0|-5|1.5|abc`, `unknown=1`) returned 400 `INVALID_INPUT`.
- Restart listed all five again; restart with a one-second window listed none while detail still returned the capabilities and the materialized `llms.txt` still read correctly from disk.
- WebMCP, with the service on a one-second window: an environment activated two seconds earlier was unlisted, yet `POST /rook/webmcp/call-tool` returned `200 {"isError":false,"content":{"echoed":"hello"}}` through the live SSE owner, after which the environment appeared again and its `activation_session_count` was 2 (`environment.presence … session_start`).
- Client UI: row order matched the API exactly, the artifact-less row showed "No capabilities", and reactivating the bottom row moved it to the top without a reload.
- Logs: zero `environment.expire`, `environment.gc` or "Garbage" entries. `environment.activate` logged `refresh` for a reactivation inside the window and `session_start` outside it. A reminder and URL credentials/query planted as `QA_SECRET_*` never appeared in `ROOK_HOME/logs/`.

## Finisher validation and integration evidence

Fresh verification passed service 69/69 plus typecheck/build, client typecheck/build and Playwright 22/22, Chrome typecheck/build and 117/117, Claude/Codex/Pi/OMP 9/9, and OpenCode 3/3 plus typecheck. Claude and Codex generated builds succeeded. The original worker's host limitations no longer reproduce. One test-only race was fixed by waiting for the asynchronous Chrome options save status. The first service run encountered concurrent dependency reinstalls in lifecycle tests after `npm ci`; setting the existing `node_modules/.rook-dependencies` stamp before retry yielded a clean run.

Finisher independently seeded `/tmp/rook-finisher-product-St4UrR` on port 17669, restarted and confirmed four persisted rows, then restarted with a one-second TTL. Direct HTTP/SSE checks verified artifact-less default listing and exclusion with `has_artifacts=true`, newest-first reactivation, expired detail readability, a successful live echo tool call outside the window, and renewed listing afterward. No GC/expire log entries. The owned service was stopped. Evidence and the standalone QA script are retained locally in `/tmp/rook-finisher-evidence/`; Playwright home is `/tmp/rook-client-qa-YQFcG8`. Production home and port were never touched.

Main was still clean at `87fe802`, already the branch base, so synchronization required no merge or conflict resolution. Supervisor cleared the reviewer gate after this validation. No remote operations were performed.

Local merge: `d3b08a58cb92b236e7d0c7728baa374046b6fa61` (implementation `19f0fae`). Confirmed ancestry and archived files on main before removing the worktree and deleting the task branch. Final bookkeeping committed separately.
