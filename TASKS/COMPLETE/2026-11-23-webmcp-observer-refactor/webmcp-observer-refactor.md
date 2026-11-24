---
type: task
status: done
board_order: 4452
created: 2026-11-23
touched: 2026-11-23
source_issue: ""
tags: [webmcp, observer]
status_history:
  - "2026-11-23 | created -> todo"
  - "2026-11-23 | todo -> in_progress | dispatched to isolated worker worktree"
  - "2026-11-23 | in_progress -> done; independent QA passed, merged locally, archived"
---

# WebMCP observer refactor

Task artifacts: this directory (`brainstorm.md`, `todos.md`, `outcome.md`).

## Desired outcome

Update Rook's WebMCP implementation across the Chrome observer and environment service so it accommodates the updated WebMCP `Tool` interface ([PR #348](https://github.com/webmachinelearning/webmcp/pull/348)), supports polyfilled pages alongside native `document.modelContext`, moves WebMCP tools out of SQLite into ephemeral in-memory live state (updated by diff and dropped on tab close, while still regenerating `webmcp/SKILL.md` for now), and removes `webmcp` capability acceptance from `/rook/environments/activate`.

## Related work

- [WebMCP multi-tab concurrent sessions](../../KANBAN/webmcp-multi-tab-sessions.md) (deferred from this task)
- [Injectable WebMCP polyfill](../2026-11-23-injectable-webmcp-polyfill/injectable-webmcp-polyfill.md) (decoupled parallel task)
- [WebMCP owner: most recently focused tab](../../KANBAN/webmcp-owner-most-recent-focus.md)
- [Injectable userscripts fallback](../../KANBAN/injectable-userscripts-fallback.md)
- [Remove database / in-memory environments](../../KANBAN/remove-database-in-memory-environments.md)
- [Agent tail notices via host hooks](../../KANBAN/agent-tail-notices-hooks.md)
