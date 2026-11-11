# Task execution: Injectable WebMCP — 1

Official task: [TASKS/KANBAN/injectable-webmcp-1.md](../../KANBAN/injectable-webmcp-1.md)
Planning directory: `TASKS/PLANNING/injectable-webmcp-1/` (becomes `TASKS/WIP/YYYY-MM-DD-injectable-webmcp-1/` at dispatch; the orchestrator updates this line then)
Worker/session: assigned at dispatch
Worktree: `<repo>/.worktrees/injectable-webmcp-1` (provisioned by orchestrator)
Branch: `injectable-webmcp-1`
Base commit: recorded at dispatch

Orchestrator: copy this template unchanged to `TASKS/PLANNING/<task>/todos.md` when planning begins. Only after the user explicitly indicates brainstorming is complete, replace placeholders and fill in a descriptive, ordered checkbox plan, including nested steps where useful. Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `, for example: `- [x] Add activation endpoint. ~ Validation tests pass.` Add a separate details section only when needed and reference it from the checklist item. The orchestrator and user should already have clearly outlined the requirements. Work within that agreed scope; escalate omitted requirements, contradictions, or necessary human decisions rather than reopening settled items. Branch/worktree steps below are defaults; follow any explicit user-directed exception supplied by the orchestrator.

Rationale and every decision are in [brainstorm.md](./brainstorm.md) (see "Decisions from chat" and "Agreement and readiness"). No compatibility code anywhere; the user is the only user.

## Checklist

- [ ] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/.
- [x] Create TASKS/PLANNING/injectable-webmcp-1/brainstorm.md and todos.md, mention the directory in the official task, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ Done 2026-11-11.
- [ ] At dispatch, move the directory to TASKS/WIP/YYYY-MM-DD-injectable-webmcp-1/ (dispatch date), and update the path here, in brainstorm.md and in the official task's mention (orchestrator).
- [ ] Review all TASKS/WIP/YYYY-MM-DD-injectable-webmcp-1 documents (worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### Slice 1: configuration and store reading (service)

- [ ] `ARTIFACT_STORES` setting: YAML list in `settings.yml`; comma-separated string in environment/`.env` (normal precedence: env > `.env` > settings.yml > defaults); entries absolute, `~/` or `file://` paths, other schemes rejected. Default: the repo's `demo-artifact-store` plus `ROOK_HOME/artifact-store`; a supplied list replaces the default. Document the defaults in the commented `settings.yml` template. Tests first (parsing, precedence, rejection, default resolution from the checkout).
- [ ] Gitignore-style matcher over the whole normalized environment id: `*`/`?` within one segment, `**` between slashes = zero or more segments, trailing `/**` = everything under but not the path itself, always anchored to the full id, no negation. Unit tests for each rule, including `web:github.com/**/main/*`, `a/**/b` matching `a/b`, and bare-site versus `/**`.
- [ ] Store reader (belongs with the artifact service, not the SQLite saved artifacts; no database involvement): read each configured store's `index.json` (`{name, artifacts:[{name,type,match,path}]}`, no version field), validate entries, read the entry's files from disk on every call, hash the script. A `webmcp` entry expects `tools.js` in `path`. Missing store: skipped silently. Malformed index or invalid entry (including unknown type): one warning in the service log, everything else keeps working. Never log script contents.
- [ ] Activation response: `POST`/`PUT /rook/environments/activate` always return `200` with `{"injections": [...]}` (empty when none matched), each with name, store, type, hash and script text; matching runs against the activated id only. Update every caller and assertion that expects `204`: service tests, Chrome observer, Mac observer (Swift transport), seed script, docs and scripts README.

### Slice 2: extension injector (Chrome observer)

- [ ] New module separate from the WebMCP relay (the relay stays unchanged in role; the two share only `document.modelContext`). It consumes `injections` from the activation response for the activated tab and runs each package in the page's main world.
- [ ] Per injection: read the page marker; `installed` or `gave_up` for the same package hash means skip. Otherwise run attempts inside the page with exponential backoff at about 1, 2, 4, 8, 16 and 30 seconds and a 10-second per-attempt timeout. Each attempt gets a fresh `AbortController`; the package receives its signal and must register tools with it. Success = the script resolves; any throw/rejection/timeout is a failure: abort that attempt's signal before retrying. On exhaustion set `gave_up`. A changed hash or a reload starts over. No tool-name verification, no `retryable` flag.
- [ ] Logging in the extension console with the existing JSON-line format: operation `injectable.install`; outcomes `installed`, `retry`, `gave_up`, `skipped`; failure categories `script_error`, `timeout`, `unsupported`, `not_ready`. Package and store names only; never page URLs, environment ids, script text or arguments. Any injection error is logged and leaves the page and its own tools untouched.
- [ ] Unit tests for the backoff/marker/abort logic (pure, injectable clock); confirm the injection mechanism works on Chimera and on a stricter-CSP site, and record which mechanism was used.

### Slice 3: demo store and Chimera package

- [ ] Add `demo-artifact-store/index.json` and `demo-artifact-store/chimera-vocal-synth/tools.js` (a copy of `rook-capabilities/.../sites/chimera-webmcp/tools.js`; the original is untouched). Rework the copy: take the injected signal and pass it to every `registerTool`, resolve on success and throw on failure, prefix tool names `chimera_`, keep the MIT notice. Entry `match`: `web:chimera-vocal-synth.vercel.app` and `web:chimera-vocal-synth.vercel.app/**`.

### Documentation

- [ ] Update `ARCHITECTURE/` (artifact service: stores and matcher; environment service: activation response; external observers: injector module, marker, retry; add a reference to the WebMCP specification https://webmachinelearning.github.io/webmcp/), `PRODUCT/`, `docs/rook-setup.md` (checking its steps by following them) and `scripts/README.md` as needed.

### Verification

- [ ] Relevant tests and checks: `cd service && npm test && npm run typecheck && npm run build`; `cd observers/chrome` tests/typecheck/build; Mac observer tests; client checks untouched but run.
- [ ] Independent product QA (isolated home and nonproduction port; never touch production data or port 7665; Chrome with WebMCP enabled and the rebuilt, reloaded extension). Record observable evidence:
  - [ ] Visit https://chimera-vocal-synth.vercel.app/: the tools are injected and `chimera_`-prefixed read-only tools (overview, state; no sound) answer through `POST /rook/webmcp/call-tool`; the generated skill exists.
  - [ ] A deep path of the site behaves the same (matching via `**`), with and without artifacts of its own.
  - [ ] A page that already publishes its own native WebMCP tools keeps them, alongside injected ones; a deliberately colliding name logs a failure and the page's tool remains.
  - [ ] A deliberately broken package in a temporary test store (not the shipped demo store): failure logged with retries then `gave_up`; nothing published to the agent.
  - [ ] Reactivation (60-second cycle) does not re-inject an installed package; reload injects again; a not-yet-ready page succeeds on a later retry.
  - [ ] Wrong/absent store entries are skipped with a warning and do not affect others.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Prepare the user-attended walkthrough per quality-assurance.md (isolated start, exact commands, click-by-click steps, evidence, limitations) and obtain **explicit user approval before integration** (the user chose a walkthrough).
- [ ] Merge locally when ready.
- [ ] Record outcome, hands-on usage instructions, and verification evidence; move artifacts to TASKS/COMPLETE/YYYY-MM-DD-injectable-webmcp-1/ and update the official task's status and links.
- [ ] For Markdown tasks, archive the card per the task-management adapter.
- [ ] Clean up worktree.

## Blockers (only when truly blocked)

- None recorded.
