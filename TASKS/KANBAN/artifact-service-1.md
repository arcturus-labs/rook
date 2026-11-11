---
type: task
status: todo
board_order: 5000
created: 2026-10-01
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Artifact service — 1

Future work backlog: [artifact-service.md](../../BACKLOG/artifact-service.md).

Starter design: [Artifact service](../../ARCHITECTURE/artifact-service.md). MVP needs discussion before implementation.

Own an environment's saved artifacts — capabilities, reminders, and metadata — and the comparison of incoming capabilities with previously approved versions. On activation, supply saved artifacts alongside their incoming counterparts. Support durable updates to writable personal skill files exposed under `ROOK_HOME/capabilities/`.

Lives alongside the environment service in one backend `service/` directory, using persistence repositories and shared SQLite.

Let users attach personal skills, instructions, and reminders to environments, maintain them, and make them available again on later visits. Track approved public capabilities and the specific content/version approved; changed public content must be revalidated rather than silently inheriting approval.

Keep personal artifacts distinct from public ones. Environment associations, storage, versioning, approval granularity, and how agents retrieve or edit artifacts remain undecided. Durable reminders should not be confused with temporary context that becomes irrelevant when leaving an environment.

## Incremental delivery

Environment-service-1 now includes minimal SQLite persistence and upserts for observer-supplied artifacts. Coordinate the boundary during its brainstorming; build on that persistence rather than implement a duplicate store or assume an empty stub remains.

Each implementation ticket defines its current slice and carries remaining additions into follow-up tickets. Saved inactive-environment queries are being reconsidered with persistence; activity history remains separate.

## Logging

Use the backend's shared Pino logger, not a separate logging system. Cover artifact operations, database/file failures, and approval/version decisions with operation/request context. Document log access and levels. Exclude capability/reminder contents, arbitrary metadata, secrets, and SQL parameter values. Verify failed operations are diagnosable without ad hoc logging.

## Planning to-dos

- [ ] Deeply consider **nested environments**: environments are often hierarchical, and artifacts hang off different levels independently. `https://example.org`, `https://example.org/project-x/`, and `https://example.org/project-x/sub` can each carry their own artifacts. Saved environments must retain artifacts at the level they arrived on, without being merged, flattened, or inferred from a parent/child. Resolve identity/normalization, inheritance vs. co-location, retrieval, and how saved sets compose when several levels are active.
- [ ] Agree on this iteration's scope, exclusions, acceptance criteria, and product QA; carry deferred items into the future card.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/artifact-service.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service — 1](../COMPLETE/2026-10-01-environment-service-1/environment-service-1.md)
- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md): takes the slice needed to hold injected (personal) WebMCP packages and mark artifact source; authoring is [webmcp-authoring-1](webmcp-authoring-1.md).
- [Rook client — 1](../COMPLETE/2026-10-01-rook-client-1/rook-client-1.md)
- [YouTube demo](youtube-demo.md) can draw on the component MVP; demo selection does not block component planning.
