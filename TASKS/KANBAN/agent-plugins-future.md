---
type: task
status: todo
board_order: 12000
created: 2026-10-05
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Agent plugins — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [agent-plugins-1](agent-plugins-1.md).
Architecture: [Agent plugins](../../ARCHITECTURE/agent-plugins.md).

## Future candidates

- Additional hosts beyond the first selected plugin.
- Expanded Rook usage instructions as functionality grows.
- Teach agents to author personal capabilities and reminders for a given environment by writing to its personal directory. Coordinate with [repository-service-future](repository-service-future.md); candidate skill path: `ROOK_HOME/capabilities/<environment>/personal/<skill>/SKILL.md`. No edit/write API required.
- Host hooks presenting activations, deactivations, and state changes as user-message-like context, subject to host support and user authorization.
