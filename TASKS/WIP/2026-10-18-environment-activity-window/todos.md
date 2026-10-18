# Task execution: Environment activity window

Official task: `TASKS/KANBAN/environment-activity-window.md`
Planning directory: `TASKS/WIP/2026-10-18-environment-activity-window/`
Worker/session: <assigned identity>
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/environment-activity-window` (provisioned by orchestrator)
Branch: `environment-activity-window`
Base commit: <committed main SHA>

Orchestrator: copy this template unchanged to `TASKS/PLANNING/<task>/todos.md` when planning begins. Only after the user explicitly indicates brainstorming is complete, replace placeholders and fill in a descriptive, ordered checkbox plan, including nested steps where useful. Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `, for example: `- [x] Add activation endpoint. ~ Validation tests pass.` Add a separate details section only when needed and reference it from the checklist item. The orchestrator and user should already have clearly outlined the requirements. Work within that agreed scope; escalate requirement questions only when a requirement has obviously been omitted.

Requirements and rationale: [brainstorm.md](./brainstorm.md) (decisions 1–10 and the orchestrator-resolved details are binding).

## Checklist

- [ ] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/.
- [x] Create TASKS/PLANNING/environment-activity-window/brainstorm.md and todos.md, mention the directory in the official task, perform brainstorming and todo list generation, and update the paths here (orchestrator).
- [x] At dispatch, move the directory to TASKS/WIP/2026-10-18-environment-activity-window/ (dispatch date), and update the path here, in brainstorm.md and in the official task's mention (orchestrator).
- [ ] Review all TASKS/WIP/YYYY-MM-DD-<task> documents (worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### Slice 1 — Storage and active-as-query (tracer bullet, TDD)

- [ ] Schema in `service/datastore/sqlite.ts`: the user deletes the database, so write NO migration. Create the v5 schema fresh (`last_activated_at` replaces `last_activation_requested_at`, plus an index on it), delete the v2/v3/v4 upgrade branches and their migration tests (e.g. `service/tests/webmcp-migration.test.ts`; keep any assertion that is still meaningful), and let any non-5 version fail with the existing reset-the-database error (add a test for that). Never touch `~/.rook`.
- [ ] Repository (`service/repositories/artifacts.ts`): activation upserts the `environments` row (so artifact-less visits persist), sets `last_activated_at`, and increments `activation_session_count` in one transaction when the previous timestamp is NULL or `now - previous > ttl`. Add a query returning environments with `last_activated_at >= now - window`, ordered most recent first, with an artifact flag. Remove `lastActivation`/`ids` if unused.
- [ ] One helper decides "has artifacts" (currently: at least one capability artifact; metadata and reminders excluded). Leave a comment-free, single-place definition so reminders can be added later.
- [ ] `Environments` service (`service/services/environment/index.ts`): delete the `active` Set, `collectGarbage`, and all `wasActive`/rollback bookkeeping around it; inject a clock and the TTL (used for the default window and session counting). `activate` and `refreshPresence` write the timestamp; `refreshPresence` no longer returns early for artifact-less environments that exist as rows (still ignore IDs with no row).
- [ ] Remove the GC timer from `service/app.ts` and `environmentGcRunPeriodSeconds`/`ENVIRONMENT_GC_RUN_PERIOD_SECONDS` from `service/config.ts` (settings template, YAML allow-list, validation), `.env.example`, scripts and tests.
- [ ] Change the `ENVIRONMENT_ACTIVATION_TTL_SECONDS` default from 600 to 1800 in config, settings template, `app.ts` fallbacks and every doc/test mention.

### Slice 2 — List/detail API

- [ ] `GET /rook/environments` accepts only `active_within_seconds` (positive whole seconds, default the TTL) and `has_artifacts` (`true`/`false`, default `false` = no filter; `true` = only environments with a capability); unknown parameters and invalid values return 400 `INVALID_INPUT`. `active` and `inactive` are removed with no compatibility handling.
- [ ] Response is an array of `{ environment_id, last_activated_at, capabilities }`, most recently activated first; capability item shapes unchanged. NULL-timestamp rows are never listed.
- [ ] Detail adds `last_activated_at` (null if never activated) and returns an empty record for an artifact-less environment that has a row.
- [ ] Tests: window boundary (elapsed == window active, elapsed > window not), custom window, default window, `has_artifacts` true/false/omitted (omitted behaves as false), ordering, artifact-less activation tracked, session-count rule, restart (reopen the same home within the window → still listed; beyond the window → not), TTL/config tests.

### Slice 3 — Capability use is not gated on activation

- [ ] Audit `service/services/webmcp/gateway.ts`, `service/api/webmcp/index.ts` and any other capability/materialized-file path; confirm none consult activation. Add tests proving a WebMCP `call-tool` (and a detail read) succeeds for an environment outside the window, and that a successful call then refreshes `last_activated_at` and applies the session-count rule. Failed calls, heartbeats, reconnects and definition syncs still never refresh it.

### Slice 4 — Consumers and docs

- [ ] Rook client (`client/src/api.ts`, `client/src/App.tsx`): consume the new array shape, call the list without `active`/`inactive`, render in server order (recency first, default), keep the "No capabilities" chip, update the empty-state copy and Playwright tests (`client/tests/*`).
- [ ] Chrome observer panel (`observers/chrome/src/panel.ts` and its tests): new query and response shape.
- [ ] Plugin skill (`plugins/skills/rook/SKILL.md`) and shared `plugins/rook-instructions.md`: new endpoint parameters (document `active_within_seconds` and `has_artifacts`, but the skill's own list call passes neither: agents see every recently active environment), array response shape, `last_activated_at`, recency order, the 30-minute default, and that inactive/older environments remain usable via detail and tool calls. Update the plugin tests/builds and READMEs that quote the old behavior (`plugins/claude-code`, `plugins/codex`, `plugins/omp`); fix `plugins/codex/fixture-qa.mjs`'s response parsing.
- [ ] Other consumers that read the list or `last_activation_requested_at` (observers, `scripts/`, `service/dev/seed.ts`, stub-site/mac-observer scripts): grep and update.
- [ ] Update PRODUCT (`environments.md`, `README.md`, `overview.md`, `vocabulary.md`) and ARCHITECTURE (`environment-service.md`, `artifact-service.md`, `rook-client.md`, `agent-plugins.md`, `external-observers.md`) and `AGENTS.md`/`scripts/README.md` build notes: no GC, DB-derived presence, new parameters/response, schema column rename, restart restoring presence, 30-minute default, artifact-less tracking, ungated capability use. Remove the now-obsolete "Persist only environments that have attached artifacts" future-behavior line and the matching BACKLOG entries (`BACKLOG/environment-service.md`, `BACKLOG/artifact-service.md`, `BACKLOG/rook-client.md` ordering item); keep a BACKLOG note that retention/pruning of artifact-less rows is deferred.

### Validation

- [ ] `cd service && npm ci && npm test && npm run typecheck && npm run build`.
- [ ] `cd client && npm ci && npm run typecheck && npm run build`; run `scripts/qa.sh`. Plugin and Chrome observer package tests/builds for everything touched.
- [ ] Independent product QA (isolated `ROOK_HOME="$PWD/.rook-demo-<task>"` and a nonproduction port; never production): seed; activate an artifact-less environment and confirm it lists with no capabilities by default and `has_artifacts=true` hides it; confirm most-recent-first order after reactivating an older one; use a tiny `active_within_seconds` (and a short `ENVIRONMENT_ACTIVATION_TTL_SECONDS` via env) to see an environment drop out of the list yet remain readable via detail and callable; restart the service within the window and confirm it is still listed; confirm no GC log entries and no `environment.expire`; check logs stay redacted.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready.
- [ ] Clean up worktree.

## Blockers (only when truly blocked)

- None.
