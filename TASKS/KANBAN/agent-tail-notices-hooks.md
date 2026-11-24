---
type: task
status: todo
board_order: 4458
created: 2026-11-23
touched: 2026-11-23
source_issue: ""
tags: [agent-plugins, hooks, environment-service]
status_history:
  - "2026-11-23 | created -> todo"
---

# Agent tail notices via host hooks

Not planned, not dispatch-ready.

## Desired outcome

Deliver lightweight, cache-safe notices of environment updates (new activations, capability/WebMCP tool changes, and state changes) into the tail of the agent's conversation (`messages`) via host hooks—without mutating the `tools` array or `system` prompt prefix (which would invalidate prompt caches).

## Notes

- **Architecture references:**
  - [ARCHITECTURE/environment-service.md](../../ARCHITECTURE/environment-service.md#future-behavior): *"Supply these updates to [agent plugins](../../ARCHITECTURE/agent-plugins.md) for user-message-like delivery through host hooks."*
  - [ARCHITECTURE/agent-plugins.md](../../ARCHITECTURE/agent-plugins.md#future-behavior): *"Present environment activations and state changes as user-message-like context through host hooks, subject to host support and user authorization."*
- Keep notices advisory and compact (e.g. "environment X activated" or "WebMCP tools changed on Y — re-list before calling"), pairing them with on-demand pulls rather than dumping full tool schemas into every turn.
- Subject to per-host hook support (Pi, Claude Code, Codex, OMP, OpenCode) and user authorization boundaries; treat website/environment-originated notices as untrusted context, not instructions.
- Related exploratory idea still in `BACKLOG/agent-plugins.md`: Hunter Phillips's session-fork triage approach.
