# Task execution: Injectable WebMCP — 1

Official task: [TASKS/KANBAN/injectable-webmcp-1.md](../../KANBAN/injectable-webmcp-1.md)
Planning directory: `TASKS/COMPLETE/2026-11-11-injectable-webmcp-1/` (dispatched 2026-11-11)
Worker/session: assigned at dispatch
Worktree: `<repo>/.worktrees/injectable-webmcp-1` (provisioned by orchestrator)
Branch: `injectable-webmcp-1`
Base commit: recorded at dispatch

Orchestrator: copy this template unchanged to `TASKS/PLANNING/<task>/todos.md` when planning begins. Only after the user explicitly indicates brainstorming is complete, replace placeholders and fill in a descriptive, ordered checkbox plan, including nested steps where useful. Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `, for example: `- [x] Add activation endpoint. ~ Validation tests pass.` Add a separate details section only when needed and reference it from the checklist item. The orchestrator and user should already have clearly outlined the requirements. Work within that agreed scope; escalate omitted requirements, contradictions, or necessary human decisions rather than reopening settled items. Branch/worktree steps below are defaults; follow any explicit user-directed exception supplied by the orchestrator.

Rationale and every decision are in [brainstorm.md](./brainstorm.md) (see "Decisions from chat" and "Agreement and readiness"). No compatibility code anywhere; the user is the only user.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Read by the replacement worker.
- [x] Create TASKS/PLANNING/injectable-webmcp-1/brainstorm.md and todos.md, mention the directory in the official task, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ Done 2026-11-11.
- [x] At dispatch, move the directory to TASKS/WIP/2026-11-11-injectable-webmcp-1/ (dispatch date), and update the path here, in brainstorm.md and in the official task's mention (orchestrator). ~ Done 2026-11-11.
- [x] Review all TASKS/WIP/YYYY-MM-DD-injectable-webmcp-1 documents (worker). ~ Read by the replacement worker.
- [x] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator). ~ Done by the orchestrator.
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker). ~ Verified cwd and branch.
- [x] Confirm the agreed scope is manageable; escalate if further decomposition is needed. ~ Manageable as one change.

### Slice 1: configuration and store reading (service)

- [x] `ARTIFACT_STORES` setting: YAML list in `settings.yml`; comma-separated string in environment/`.env` (normal precedence: env > `.env` > settings.yml > defaults); entries absolute, `~/` or `file://` paths, other schemes rejected. Default: the repo's `demo-artifact-store` plus `ROOK_HOME/artifact-store`; a supplied list replaces the default. Document the defaults in the commented `settings.yml` template. Tests first (parsing, precedence, rejection, default resolution from the checkout). ~ config.ts + tests (parsing, precedence, rejection, defaults, template).
- [x] Gitignore-style matcher over the whole normalized environment id: `*`/`?` within one segment, `**` between slashes = zero or more segments, trailing `/**` = everything under but not the path itself, always anchored to the full id, no negation. Unit tests for each rule, including `web:github.com/**/main/*`, `a/**/b` matching `a/b`, and bare-site versus `/**`. ~ matching.ts + artifact-matching.test.ts.
- [x] Store reader (belongs with the artifact service, not the SQLite saved artifacts; no database involvement): read each configured store's `index.json` (`{name, artifacts:[{name,type,match,path}]}`, no version field), validate entries, read the entry's files from disk on every call, hash the script. A `webmcp` entry expects `tools.js` in `path`. Missing store: skipped silently. Malformed index or invalid entry (including unknown type): one warning in the service log, everything else keeps working. Never log script contents. ~ stores.ts + artifact-stores.test.ts.
- [x] Activation response: `POST`/`PUT /rook/environments/activate` always return `200` with `{"injections": [...]}` (empty when none matched), each with name, store, type, hash and script text; matching runs against the activated id only. Update every caller and assertion that expects `204`: service tests, Chrome observer, Mac observer (Swift transport), seed script, docs and scripts README. ~ 200 {injections} for POST/PUT; service tests, client spec, Mac transport/smoke, docs updated (seed script uses response.ok, unchanged); Mac response bound raised to 4 MiB.

### Slice 2: extension injector (Chrome observer)

- [x] New module separate from the WebMCP relay (the relay stays unchanged in role; the two share only `document.modelContext`). It consumes `injections` from the activation response for the activated tab and runs each package in the page's main world. ~ injector.ts + injectable-page.ts; worker asks the relay to reconcile after an install (needed: otherwise the relay finds nothing until its next refresh).
- [x] Per injection: read the page marker; `installed` or `gave_up` for the same package hash means skip. Otherwise run attempts inside the page with exponential backoff at about 1, 2, 4, 8, 16 and 30 seconds and a 10-second per-attempt timeout. Each attempt gets a fresh `AbortController`; the package receives its signal and must register tools with it. Success = the script resolves; any throw/rejection/timeout is a failure: abort that attempt's signal before retrying. On exhaustion set `gave_up`. A changed hash or a reload starts over. No tool-name verification, no `retryable` flag. ~ Marker `__rookInjectables`, backoff, 10 s timeout, per-attempt AbortController; page returns its events and the worker logs them when the loop ends.
- [x] Logging in the extension console with the existing JSON-line format: operation `injectable.install`; outcomes `installed`, `retry`, `gave_up`, `skipped`; failure categories `script_error`, `timeout`, `unsupported`, `not_ready`. Package and store names only; never page URLs, environment ids, script text or arguments. Any injection error is logged and leaves the page and its own tools untouched. ~ injectable.install; categories script_error/timeout/unsupported/not_ready.
- [x] Unit tests for the backoff/marker/abort logic (pure, injectable clock); confirm the injection mechanism works on Chimera and on a stricter-CSP site, and record which mechanism was used. ~ injectable-page.test.ts (fake clock), injector.test.ts, injectable-e2e.test.ts (real Chromium). Mechanism: executeScript world MAIN + AsyncFunction over text. Chimera (no CSP): works. Strict CSP (script-src 'self'): blocked, reported `unsupported`, gave_up after ~63 s. A userScripts-based fallback is NOT implemented (would need a permission and a user toggle): decision for the user.

### Slice 3: demo store and Chimera package

- [x] Add `demo-artifact-store/index.json` and `demo-artifact-store/chimera-vocal-synth/tools.js` (a copy of `rook-capabilities/.../sites/chimera-webmcp/tools.js`; the original is untouched). Rework the copy: take the injected signal and pass it to every `registerTool`, resolve on success and throw on failure, prefix tool names `chimera_`, keep the MIT notice. Entry `match`: `web:chimera-vocal-synth.vercel.app` and `web:chimera-vocal-synth.vercel.app/**`. ~ Done; test asserts parse, prefixes, MIT notice, matching.

### Documentation

- [x] Update `ARCHITECTURE/` (artifact service: stores and matcher; environment service: activation response; external observers: injector module, marker, retry; add a reference to the WebMCP specification https://webmachinelearning.github.io/webmcp/), `PRODUCT/`, `docs/rook-setup.md` (checking its steps by following them) and `scripts/README.md` as needed. ~ ARCHITECTURE/, PRODUCT/, docs/rook-setup.md (its new Chimera step run against an isolated service), scripts/README.md, observers/chrome/README.md.

### Verification

- [x] Relevant tests and checks: `cd service && npm test && npm run typecheck && npm run build`; `cd observers/chrome` tests/typecheck/build; Mac observer tests; client checks untouched but run. ~ service 84, chrome 134, Mac swift 31, client typecheck/build, scripts/qa.sh 22 all pass.
- [~] Independent product QA (automated real-Chromium runs done; user-attended walkthrough pending) (isolated home and nonproduction port; never touch production data or port 7665; Chrome with WebMCP enabled and the rebuilt, reloaded extension). Record observable evidence:
  - [x] Visit https://chimera-vocal-synth.vercel.app/: the tools are injected and `chimera_`-prefixed read-only tools (overview, state; no sound) answer through `POST /rook/webmcp/call-tool`; the generated skill exists.
  - [x] A deep path of the site behaves the same (matching via `**`), with and without artifacts of its own.
  - [x] A page that already publishes its own native WebMCP tools keeps them, alongside injected ones; a deliberately colliding name logs a failure and the page's tool remains.
  - [x] A deliberately broken package in a temporary test store (not the shipped demo store): failure logged with retries then `gave_up`; nothing published to the agent.
  - [x] Reactivation (60-second cycle) does not re-inject an installed package; reload injects again; a not-yet-ready page succeeds on a later retry.
  - [x] Wrong/absent store entries are skipped with a warning and do not affect others.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Prepare the user-attended walkthrough per quality-assurance.md (isolated start, exact commands, click-by-click steps, evidence, limitations) and obtain **explicit user approval before integration** (the user chose a walkthrough).
- [ ] Merge locally when ready.
- [ ] Record outcome, hands-on usage instructions, and verification evidence; move artifacts to TASKS/COMPLETE/YYYY-MM-DD-injectable-webmcp-1/ and update the official task's status and links.
- [ ] For Markdown tasks, archive the card per the task-management adapter.
- [ ] Clean up worktree.

## QA evidence (replacement worker, real Chromium with `--enable-features=WebMCP` and the built extension; isolated homes, ports 17665/17666)

- Chimera (live site): worker logged `retry` (`script_error`, page not ready) then `installed` on attempt 2; `chimera_get_overview` and `chimera_get_voice_state` answered through `POST /rook/webmcp/call-tool` (isError false); detail lists the six `chimera_` tools and the generated webmcp capability.
- Deep path: the live site returns 404 for sub-paths (no activation), so `**` was proven with a local page at `/deep/page` plus `web:127.0.0.1:*/**` in a temporary store: injected there; HTTP and unit tests cover bare-site versus `/**`.
- Native tool coexistence and collision: page registered `page_tool`; temp package `collide` registering the same name failed (`script_error`), 7 attempts, `gave_up`; `page_tool` still answers `{from: page-native}`; `qa_ok` injected alongside.
- Broken package `throws`: retries, `gave_up`; nothing published; the page marker shows `gave_up`.
- Reactivation: `skipped`, installs stay at 1; reload: `installed` again (new document).
- Store warnings: invalid entry, unknown type and missing script each one warning per activation with store/entry names only, absent store silent, no script text in the service log.
- Strict CSP (`script-src 'self'`, hermetic page): `unsupported` on every attempt, `gave_up` after ~63 s; the page is untouched. Not implemented: a CSP-proof mechanism (`chrome.userScripts`).

## User-attended walkthrough handoff

```sh
cd <worktree> && cd observers/chrome && npm ci && npm run build && cd ../..
export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
scripts/run.sh
```
Chrome launched with `--enable-features=WebMCP` and a throwaway profile: Load unpacked `observers/chrome/`, set the extension's service port to 17665, grant all-sites access. Open https://chimera-vocal-synth.vercel.app/ , wait ~15 s, open the extension's service worker console and look for `injectable.install` (`installed`). Then `curl -s -XPOST 127.0.0.1:17665/rook/webmcp/call-tool -H 'content-type: application/json' -d '{"environment_id":"web:chimera-vocal-synth.vercel.app","tool_name":"chimera_get_voice_state","args":{}}'`, and see the six `chimera_` tools in `http://127.0.0.1:17665/rook/client/`. Optional: point `ARTIFACT_STORES` at a temp store with a throwing `tools.js` (match `web:chimera-vocal-synth.vercel.app/**`) to watch retries and `gave_up`. Stop: `scripts/run.sh stop`, remove `.rook-demo`.

## Blockers (only when truly blocked)

- None recorded.
