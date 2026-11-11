---
type: task
status: todo
board_order: 4500
created: 2026-10-26
touched: 2026-10-26
source_issue: ""
tags: []
status_history:
  - "2026-10-26 | created -> todo"
---

# Remove the database; keep environment and skill state in memory

> [!WARNING] Reconsider whether to do this task at all
> Before planning or implementation, think hard about whether removing the database is actually the right direction. This task is not an agreed architectural decision. Explicitly decide whether to proceed, revise it, or abandon it.

## Desired outcome

Completely remove the current database and keep environment records, skill details, and other observer-supplied artifacts in process memory only. Prepare for WebMCP definitions to change fluidly as pages register and unregister tools, without stale persisted definitions becoming authoritative.

Later, reintroduce a data store **only for the artifact service**, supporting injection of WebMCPs into existing pages, environment reminders, community agent skills and capabilities, and other user-added artifacts. That future store must not recreate persistent observer/environment history. Implementing it or those injection features is outside this task.

## Required decisions before implementation

- [ ] Resolve artifact verification: distinguish digest/integrity checks from trust, version review and execution authorization. Decide how verification survives (or deliberately does not survive) restarts, what changes invalidate it, and how rapidly changing WebMCP tool definitions are handled. Do not silently approve changed content.
- [ ] Inventory lost capabilities and obtain explicit agreement that the losses are acceptable. Include durable environment-entry/session counts (`activation_session_count`), historical last-entry times, restart-restored presence, saved inactive-environment lookup, and retained artifact details. Distinguish current behavior from planned approval/history features.
- [ ] Decide whether session counts are removed altogether or exist only for the current process lifetime; they must not remain durable through another hidden store or logs used as a replacement database.
- [ ] Define in-memory retention/cleanup and restart behavior, activation-only environments, omitted-artifact semantics, and WebMCP ownership/disconnect/unregister behavior. Presence-window expiry and loss of a live tool registration are separate events.
- [ ] Resolve filesystem materialization: agents currently read skill/reminder paths. Decide whether generated files remain disposable projections, how stale files are removed, and how to satisfy memory-only skill details without introducing a filesystem source of truth.
- [ ] Decide the safe transition for existing production data. No automatic destructive deletion of an existing database; agree backup/removal instructions and any desired historical analysis first.

## Acceptance criteria

- [ ] No runtime database, database schema/migration logic, or database dependency remains; environment and observer-artifact state is memory-only under the agreed materialization policy.
- [ ] Registering, changing and unregistering WebMCP tools updates exposed definitions and generated agent access consistently; unavailable or removed tools do not remain falsely advertised as live.
- [ ] Restart, observer reconnection, inactive-detail lookup and history behavior match the explicitly agreed losses and lifecycle contract.
- [ ] Artifact verification follows the agreed policy; definition changes never silently inherit approval.
- [ ] Update affected APIs, client behavior, tests, scripts, setup guide, product/architecture docs and project guidance to remove persistence assumptions.
- [ ] Independently verify real observer discovery, tool registration/change/removal, agent-readable skills, service restart/recovery, and the accepted loss of historical queries using an isolated home and nonproduction port. Record observable evidence; leave production data untouched.

## Planning

Captured task only; not ready for dispatch. When planning begins, create and link `TASKS/PLANNING/remove-database-in-memory-environments/` with `brainstorm.md` and `todos.md`. Verification policy and explicit acceptance of capability losses are implementation gates.

## Related work

- [Artifact service — 1](artifact-service-1.md): this task supersedes that card's assumption that future work should build on shared environment-service SQLite persistence. Reconcile its scope during planning; future persistence belongs only to the artifact service.
- [Environment service architecture](../../ARCHITECTURE/environment-service.md)
- [Artifact service architecture](../../ARCHITECTURE/artifact-service.md)
