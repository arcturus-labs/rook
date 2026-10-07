---
type: task
status: todo
board_order: 11000
created: 2026-10-05
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Rook client — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [rook-client-1](rook-client-1.md).
Architecture: [Rook client](../../ARCHITECTURE/rook-client.md).

## Future candidates

- Present **nested environments**: artifacts can hang off different levels independently (e.g. `https://example.org`, `https://example.org/project-x/`). Show hierarchy and per-level artifacts, and decide whether the client renders a tree, grouped siblings, or an explicit parent/child relationship. Coordinate with [artifact-service-1](artifact-service-1.md) and [environment-service-future](environment-service-future.md).
- Environment ordering and recently active environments.
- Search and richer environment lookup.
- Show all capabilities, including those not approved for agent use, with their approval status.
- Present [environment offers](environment-service-future.md#environment-offers): capabilities and reminders, temporary/permanent acceptance or rejection, and changed items needing renewed approval.
- Richer capability inspection and approval/rejection workflows; use artifact-service-backed decisions.
