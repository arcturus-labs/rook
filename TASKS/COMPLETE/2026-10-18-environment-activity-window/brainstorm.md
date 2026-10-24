# Brainstorm: Environment activity window

Official task: [environment-activity-window](environment-activity-window.md) (archived with this directory) Archive directory: `TASKS/COMPLETE/2026-10-18-environment-activity-window/` Execution plan: [todos.md](./todos.md) Status: complete

## Initial user details

Background (from conversation, 2026-10-18): today the service keeps an in-memory `Set` of active environment IDs plus a periodic garbage collector (`ENVIRONMENT_GC_RUN_PERIOD_SECONDS`, default 60s) that removes IDs whose persisted `last_activation_requested_at` is older than `ENVIRONMENT_ACTIVATION_TTL_SECONDS` (default 600s). The user finds the GC piece complex and considered lazy expiry on read. Better: remove the in-memory store entirely so "active" is a query, so nothing needs to expire. This is single-user/local; the client polls every 5s, so SQLite read load is irrelevant (one indexed query over a few rows).

Agreed decisions (user):

1. **No in-memory active set, no GC, no lazy expiry.** `active` = `last_activated_at >= now - active_within_seconds`. Expired means strictly older than the window (elapsed > window); active means elapsed <= window. One clock source, injectable in tests.
2. **Restart behavior changes and the user likes it:** persisted timestamps restore presence after restart (within the window).
3. **Session counting:** `activation_session_count` increments inside the activation transaction when there is no previous timestamp or `now - previous > ENVIRONMENT_ACTIVATION_TTL_SECONDS` (previously: ID absent from memory set). Same semantic, atomic.
4. **Artifact-less environments are tracked.** The user wants to keep websites with no capabilities, accepting that there may be many (e.g. every tweet URL). **No pruning/retention now** ("we'll see how big of a problem it becomes"; may never matter). Do not build option A (prune) and do not hide them by default in the service.
5. **List endpoint parameters.** Remove `active` and `inactive`. Parameters become:
   - `active_within_seconds`: explicit query parameter, defaults to `ENVIRONMENT_ACTIVATION_TTL_SECONDS`.
   - `has_artifacts`: Boolean, default `false` (no filter); `true` restricts to environments with artifacts. Today "artifacts" means capabilities; it is expected to include reminders soon, so implement it behind a single helper that is easy to extend.
6. **Ordering:** list results are ordered by recency, most recently activated first. The client uses that order by default.
7. **Rename** `last_activation_requested_at` → `last_activated_at` (response field and DB column; the database is deleted, no migration).
8. **Capability use is never gated on activation.** WebMCP `call-tool` and any other capability usage must work for any saved environment whether or not it is currently active. A successful tool call still refreshes `last_activated_at` (and session-count rule) as it does today.
9. **TTL default becomes 30 minutes** (`ENVIRONMENT_ACTIVATION_TTL_SECONDS` = 1800) everywhere it is documented or defaulted.
10. Plugin instructions (shared skill and `plugins/rook-instructions.md`) must be updated for the new list API.

## Orchestrator-resolved details (not explicitly decided by the user; revisit if wrong)

These follow from the decisions above. They are recorded so the worker does not reopen them and so the user can veto.

- **Response shape.** To carry `last_activated_at` and a guaranteed order, the list response changes from a JSON object keyed by environment ID to an **array** of `{ environment_id, last_activated_at, capabilities }`, most recent first. Capability item shapes (`{type, name, path, header?}`) are unchanged. No compatibility shim (the project forbids old-route/compat shims). Detail also gains `last_activated_at`.
- **`has_artifacts` semantics (user correction, 2026-10-18).** Boolean, **default `false`**. `false` → no filter: every recently activated environment is returned, including artifact-less ones. `true` → only environments with at least one capability artifact. There is no "only without artifacts" mode. Metadata-only or reminder-only environments count as having no artifacts for now.
- **Defaults per consumer.** Everyone uses the default (`has_artifacts=false`): the agent plugin skill, the Rook client and the Chrome panel all see every recently active environment, because agents should see all of them. The client already renders "No capabilities". The user plans to pass `has_artifacts=true` later (probably in the client), but **not in this task**; do not add UI or skill text for it beyond documenting the parameter.
- **`active_within_seconds` validation.** Positive whole number; invalid → 400 `INVALID_INPUT`. Upper bound: keep within safe integer millisecond arithmetic. A very large value lists everything ever activated.
- **Never-activated rows** (NULL timestamp, e.g. created only by a WebMCP definition sync) are never returned by list; detail still returns them.
- **Artifact-less persistence.** Activation upserts the `environments` row (creating it if missing) before recording the timestamp. `detail` for an artifact-less environment returns empty capabilities/reminders and `{}` metadata rather than 404 (it now exists as a record).
- **GC setting removal.** `ENVIRONMENT_GC_RUN_PERIOD_SECONDS` is removed from config, the settings template, `.env.example`, docs and tests. The YAML key becomes unknown (startup failure only if a user uncommented it).
- **Schema (user decision: delete the database, no migration).** Bump `PRAGMA user_version` to 5 with the new `environments` schema (`last_activated_at` column plus an index on it) created fresh. Write **no** migration code and remove the v2/v3/v4 upgrade paths and their migration tests; any older database fails with the existing "stop Rook and reset rook.sqlite…" error. The user will delete their real database (`~/.rook/rook.sqlite*`) themselves when merging. The worker must never touch `~/.rook`; use only isolated `ROOK_HOME`s.

## Out of scope

- Pruning/retention of artifact-less rows; collapsing `web:<URL>` identities to origins; search; hierarchical composition; any deactivation route.
- Changing WebMCP transport registration (60s expiry, credentials, pending calls): it stays in memory.

## Round 1 — High-level unresolved issues

None outstanding. The user directed dispatch after the conversation above.

## Agreement / readiness

Scope, API shape and behavior are as listed above. Acceptance criteria and QA plan are in [todos.md](./todos.md). Agreed by the user in conversation on 2026-10-18 ("This is a good task. Can you get it set up and going?"); orchestrator-resolved details above are flagged for veto.
