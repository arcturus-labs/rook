---
type: task
status: todo
board_order: 5000
created: 2026-10-01
touched: 2026-10-04
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Repository service

Starter design: [Repository service](../../ARCHITECTURE/repository-service.md). MVP needs discussion before implementation.

Renamed from personal capabilities and memories. Own saved capabilities, reminders, metadata, and comparison of incoming capabilities with previously approved versions. On activation, supply saved capabilities, reminders, and metadata alongside their incoming counterparts. Support durable updates to writable personal skill files exposed under `ROOK_HOME/skills/`.

Lives alongside the environment service in one backend `service/` directory, using persistence repositories and shared SQLite. This business component is distinct from the persistence repository layer.

Let users attach personal skills, instructions, and memories to environments, maintain that content, and make it available again on later visits. Track approved external capabilities and the specific content/version approved; changed external content must be revalidated rather than silently inheriting approval.

Keep user-authored editable material distinct from publisher-owned artifacts. Environment associations, storage, versioning, approval granularity, and how agents retrieve or edit content remain undecided. Durable memories should not be confused with temporary context that becomes irrelevant when leaving an environment.

## Planning to-dos

- [ ] Agree on the repository service MVP and create a separate implementation task describing its scope, exclusions, acceptance criteria, and product QA expectations.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/repository-service.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service](environment-service.md)
- [Rook client](rook-client.md)
- [Define first demo](define-first-demo.md) can draw on the component MVP; demo selection does not block component planning.
