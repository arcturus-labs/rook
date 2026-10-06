---
type: task
status: todo
board_order: 8000
created: 2026-10-05
touched: 2026-10-06
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Environment service — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [environment-service-1](environment-service-1.md).
Architecture: [Environment service](../../ARCHITECTURE/environment-service.md).

## Future candidates

- Environment display names: accept a human-readable name through the activate API, persist it, and expose it in list/detail. Decide fallback to environment ID, update semantics on reactivation, and whether deactivate clears it. Coordinate with the client's list/detail presentation.
- Saved capabilities/reminders/metadata integration, delivered with [repository-service-1](repository-service-1.md).
- Retained inactive environments/history; define scope with persistence work.
- Multiple observer sources.
- Additional capability types, including MCP server details.
- State changes, search, and hook-facing updates.
- Inactivity timeout (roughly ten minutes) and richer freshness tracking; deferred from iteration 1.
- Capability/reminder file-edit handling, possibly file watchers; no edit/write API endpoint.
- Revisit per-agent/session capability views if needed; iteration 1 uses shared directories.
- Per-capability get endpoint (from rook-client-1 planning): `GET /rook/environments/capability?environment_id=...&type=...&name=...` returning one artifact + path. Iteration 1 uses the full detail response; revisit size/need later.

## Environment offers

- Present observer-supplied capabilities and reminders as an **environment offer**, not automatic acceptance.
- User accepts or rejects use temporarily or permanently; temporary lifetime to define during that iteration.
- Persist decisions through the repository layer into the database; coordinate with [repository-service-future](repository-service-future.md).
- Hash the complete contents of each capability, including all files in a skill. Re-offer only changed items when new content arrives; unchanged approvals remain applicable. Define reminder identity/version handling alongside offers.
- Coordinate approval visibility with [rook-client-future](rook-client-future.md).

Prior art: `/Users/johnberryman/projects/github/arcturus-labs/old-rook/ARCHITECTURE/server.md`, “Environment offer and approval”; `server/src/runtime/services/AgentRuntimeManager.ts`, `resolveEnvironmentOffer`. Old Rook offers bundles; the new requirement is finer-grained changed-capability approval, not blind reuse of bundle semantics.
