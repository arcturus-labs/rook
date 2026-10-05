---
type: task
status: todo
board_order: 3000
created: 2026-10-01
touched: 2026-10-04
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Environment service

Planning underway with the user; no implementation authorized.

Planning: [brainstorm](../WIP/environment-service/brainstorm.md) · [todos](../WIP/environment-service/todos.md).

Receive environment observations and state changes from detectors and participating environments. Maintain a common picture of the user's environments, discover their available capabilities, and coordinate notifying the user and accepting or rejecting those capabilities. Support environment-originated updates, such as selected text or entering a game area, through appropriately authorized external observers.

This is environment infrastructure for existing agents, not a new assistant runtime. Starter design: [Environment service](../../ARCHITECTURE/environment-service.md).

Activation takes required environment ID and observer-source strings, plus optional structured capabilities (agent skills, llms.txt, MCP server details, etc.), reminders string, and metadata. Discuss the capabilities schema closer to implementation; architecture documentation stays high-level. Deactivation takes only environment ID and observer source. Maintain active state in memory, combine incoming content with repository content, and expose skills under `ROOK_HOME/skills/` with durable write-back for writable personal skills. Timestamp/freshness tracking comes later. Shared durable storage is SQLite; exact API/content contracts remain open.

The environment service directly exposes `list_environments(active=true, inactive=false)`. Both arguments are Booleans; no arguments lists all active environments. Return a dictionary keyed by environment ID with capability information as values, including skill-file headers for agent skills. Define the detailed schema closer to implementation. Plugins explain how agents use this endpoint, and the Rook client uses it to list environments. Richer lookup such as search is future work. This replaces the separate MCP agent connection component.

## Planning to-dos

- [ ] Agree on the environment service MVP and create a separate implementation task describing its scope, exclusions, acceptance criteria, and product QA expectations.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/environment-service.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [External observers](external-observers.md)
- [Repository service](repository-service.md)
- [Rook client](rook-client.md)
- [Define first demo](define-first-demo.md) can draw on the component MVP plan; choosing a demo does not block this component's planning.
