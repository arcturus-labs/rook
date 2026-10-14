---
type: task
status: todo
board_order: 330
created: 2026-10-14
touched: 2026-10-14
tags: []
---

# Claude Code Rook plugin

Implement the current Pi Rook capability set as a native Claude Code plugin: shared skill, correctly resolved service location, persistent/reinjected compaction and known-ID recovery guidance. No custom tool, heartbeat, activation-on-read, unsolicited state delivery or automatic authorization.

Operator waived brainstorming and authorized autonomous planning, implementation, real-agent fixture QA, local merge and cleanup. Second serial task; starts only after Codex task lands and is cleaned up. No remote publication.

Planning: [brainstorm](../WIP/claude-code-plugin-1/brainstorm.md) · [todos](../WIP/claude-code-plugin-1/todos.md).

## Acceptance

- Native plugin skills/hooks load in installed Claude Code, including unrelated cwd and paths with spaces; canonical shared sources/configuration reused without drift.
- Lifecycle guidance survives supported compact/resume paths; safe configuration/load errors and no startup networking.
- Fresh real Claude Code agent discovers and uses observed fixture llms.txt or WebMCP through Rook; evidence proves behavior, not just loading.
- Tests, installation/trust/config/diagnostic docs and reproducible live QA present.
- Merge, archive, owned-resource stop and worktree/branch cleanup complete before OMP/OpenCode begins.
