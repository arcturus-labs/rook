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

# Repository service — 1

Future work: [repository-service-future](repository-service-future.md).

Starter design: [Repository service](../../ARCHITECTURE/repository-service.md). MVP needs discussion before implementation.

Renamed from personal capabilities and memories. Own saved capabilities, reminders, metadata, and comparison of incoming capabilities with previously approved versions. Possible future rename to artifact service; decide during repository-service-1 planning. On activation, supply saved capabilities, reminders, and metadata alongside their incoming counterparts. Support durable updates to writable personal skill files exposed under `ROOK_HOME/capabilities/`.

Lives alongside the environment service in one backend `service/` directory, using persistence repositories and shared SQLite. This business component is distinct from the persistence repository layer.

Let users attach personal skills, instructions, and memories to environments, maintain that content, and make it available again on later visits. Track approved external capabilities and the specific content/version approved; changed external content must be revalidated rather than silently inheriting approval.

Keep user-authored editable material distinct from publisher-owned artifacts. Environment associations, storage, versioning, approval granularity, and how agents retrieve or edit content remain undecided. Durable memories should not be confused with temporary context that becomes irrelevant when leaving an environment.

## Incremental delivery

Environment-service-1 now includes minimal SQLite persistence and upserts for observer-supplied capabilities, reminders, and metadata. Coordinate the boundary during its brainstorming; build on that persistence rather than implement a duplicate store or assume an empty stub remains.

Each implementation ticket defines its current slice and carries remaining additions into follow-up tickets. Saved inactive-environment queries are being reconsidered with persistence; activity history remains separate.

## Logging

Use the backend's shared Pino logger, not a separate logging system. Cover repository operations, database/file failures, and approval/version decisions with operation/request context. Document log access and levels. Exclude capability/reminder contents, arbitrary metadata, secrets, and SQL parameter values. Verify failed operations are diagnosable without ad hoc logging.

## Planning to-dos

- [ ] Deeply consider **nested environments**: environments are often hierarchical, and artifacts hang off different levels independently. `https://example.org`, `https://example.org/project-x/`, and `https://example.org/project-x/sub` can each carry their own capabilities and reminders. Saved environments must retain artifacts at the level they arrived on, without being merged, flattened, or inferred from a parent/child. Resolve identity/normalization, inheritance vs. co-location, retrieval, and how saved sets compose when several levels are active.
- [ ] Strongly consider **artifact** as the umbrella term for capabilities (skills, llms.txt, etc.), reminders, metadata, and future environment-associated content. Consider renaming this component **Artifact service** and aligning API/documentation terminology. This is a proposal to resolve during planning, not an approved rename.
- [ ] Agree on this iteration's scope, exclusions, acceptance criteria, and product QA; carry deferred items into the future card.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/repository-service.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service — 1](environment-service-1.md)
- [Rook client — 1](rook-client-1.md)
- [Demo — 1](demo-1.md) can draw on the component MVP; demo selection does not block component planning.
