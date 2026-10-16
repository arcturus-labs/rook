---
type: task
status: done
board_order: 500
created: 2026-10-11
touched: 2026-10-12
source_issue: ""
tags: []
status_history:
  - "2026-10-11 | created -> todo; planning started"
  - "2026-10-11 | todo -> in_progress; isolated TDD workflow launched"
  - "2026-10-12 | in_progress -> done; user approved prompt text, merged"
---

# Environment lifecycle — 1

Prioritize planning before [WebMCP — 1](webmcp-1.md).

Planning directory: [TASKS/WIP/2026-10-11-environment-lifecycle-1/](../WIP/2026-10-11-environment-lifecycle-1/)
- [Brainstorm](../WIP/2026-10-11-environment-lifecycle-1/brainstorm.md)
- [Execution plan](../WIP/2026-10-11-environment-lifecycle-1/todos.md) — approved implementation checklist; isolated sequential component stages, integration, and fresh review.

## Desired outcome

The service owns expiry of environments that have not been reported/activated for a sufficiently long time, without relying on observers to deactivate them. Expiry must not discard saved artifacts or prevent an agent from continuing work on a known environment.

Investigate unexpected activation after service startup. Do not assume saved SQLite environments are being activated: current code initializes an empty active set and the restart regression test passes. Chrome currently re-reports retained browser-session memberships on observation events; establish the actual source of unexpected activations and agree any correction separately. Subsequent investigation revealed unintended observer history replay. Simplify the observer to activation-only: immediately activate the focused leaf and ancestors with discovered content, then reactivate only that current hierarchy every `OBSERVER_REACTIVATE_PERIOD` seconds. Remove dwell/attention periods, deactivation, reference counting, retained visit history, and startup presence reconciliation. Delete the server deactivation endpoint entirely.

Add shared, persistent plugin instructions explaining that environments still relevant to the user's conversation, their skills/capabilities, and recovery information must survive compaction. Losing page focus does not mean the user stopped working with its concepts. Agents can retrieve a known environment's saved capabilities, reminders, and paths using the detail endpoint even after it leaves the active list. This guidance must apply across plugins, not only Pi, and must not itself disappear through compaction.

Persist per-environment activation metadata on the environment row: latest observer activation-request time, and a counter incremented only when an activation request finds the environment absent from the server's active set. Repeated requests while active refresh the timestamp without incrementing the counter. Proposed names: `last_activation_requested_at` and `activation_session_count`; finalize naming and failure semantics during planning. These persisted values must not restore active presence after restart.

Add environment IDs to server lifecycle diagnostics as proposed by the user; explicitly reconcile sensitive URL/path exposure with logging policy before implementation. Do not expand this to artifact contents.

## Compatibility and reset policy

Clean break authorized: replace old behavior without compatibility branches across the affected observer, service, and plugin code. No database backfill is required; the user authorizes deleting the existing database for this change if needed. No deletion has been performed during planning. Document reset/reload steps and avoid unrelated deletions.

## Planning boundaries

- Keep an in-memory `Set<string>` of active IDs. Persist timestamps/counters only in SQLite through repositories. GC reads persisted timestamps for active IDs (batching allowed) and removes stale IDs only from the set; do not introduce an in-memory timestamp map.
- `ENVIRONMENT_ACTIVATION_TTL_SECONDS: 600`, `ENVIRONMENT_GC_RUN_PERIOD_SECONDS: 60`, and `OBSERVER_REACTIVATE_PERIOD_SECONDS: 60`, with explanatory settings descriptions. Session counting follows actual set membership, not lazy deadline-based removal.
- Service settings remain commented YAML-capable; extension settings stay in its options/local storage with observer namespacing. `ROOK_PORT`/`LOG_LEVEL` remain unchanged.
- Remove discovery caching entirely. Observe only the active tab of the focused normal Chrome window. Probe/report hierarchy levels independently in parallel, once per level after its probe finishes; always report the leaf, ancestors only with discovered content. Preserve current URL normalization/discovery formats. Let started probes report even after focus changes; new focus observations proceed independently without cancellation or reconciliation.
- Add `PRODUCT/environments.md` covering environment concepts, hierarchy, attachments, and agent API/filesystem access; distinguish current behavior from future physical-location/event examples.
- No observer aging or deactivation remains in the selected design.
- Do not equate observer presence with ongoing conversational relevance.
- Do not invent an agent heartbeat or make detail reads refresh presence without agreement.
- Determine the shared persistent-instruction mechanism; Pi currently persistently injects only the base URL, while usage guidance lives in the shared skill.

## Proposed acceptance criteria — finalize in planning

- Startup does not activate saved environments merely because they exist on disk; observer-driven reactivation is understood and its agreed behavior tested.
- Server-owned expiry removes stale active presence while retaining saved detail/artifact access.
- Focus activation, periodic current-focus refresh, GC expiry, session counting, and removal of the deactivation route have deterministic tests; historical environments are never replayed.
- Shared persistent guidance preserves relevant environment context through compaction and explains recovery by known environment ID. Mandatory user review of all Rook-supplied instructions/prompts before task completion; one shared source for current and future hosts.
- Isolated product validation covers startup, expiry, saved detail retrieval, and plugin instructions without touching production data.
- Update PRODUCT/ and ARCHITECTURE/ comprehensively for the selected design, including new `PRODUCT/environments.md`, lifecycle/discovery, API removal, settings, persistence/GC, logging policy, and shared plugin instructions. Remove obsolete behavioral descriptions and keep indexes/references consistent.

Promotes the inactivity-timeout/freshness item from `BACKLOG/environment-service.md`. Planning approved and implementation authorized after independent review. Mandatory user prompt review gates completion. [Dispatch/worktree/run details](../WIP/2026-10-11-environment-lifecycle-1/dispatch.md) are recorded in the planning directory.
