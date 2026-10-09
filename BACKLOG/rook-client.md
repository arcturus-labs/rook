# Backlog — Rook client

Quick capture, not the official task system. Deferred ideas and requirements for the Rook client; see [rook-client-1](../TASKS/KANBAN/rook-client-1.md) and [Rook client](../ARCHITECTURE/rook-client.md). When an item is promoted, check it off and link/reference the official task.

- [ ] Present **nested environments**: artifacts can hang off different levels independently (e.g. `https://example.org`, `https://example.org/project-x/`). Show hierarchy and per-level artifacts, and decide whether the client renders a tree, grouped siblings, or an explicit parent/child relationship. Coordinate with [artifact-service-1](../TASKS/KANBAN/artifact-service-1.md) and [environment-service.md](environment-service.md).
- [ ] Environment ordering and recently active environments.
- [ ] Search and richer environment lookup.
- [ ] Show all capabilities, including those not approved for agent use, with their approval status.
- [ ] Present [environment offers](environment-service.md#environment-offers): capabilities and reminders, temporary/permanent acceptance or rejection, and changed items needing renewed approval.
- [ ] Richer capability inspection and approval/rejection workflows; use artifact-service-backed decisions.
