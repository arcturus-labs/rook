---
type: task
status: in-progress
board_order: 4452
created: 2026-11-23
touched: 2026-11-23
source_issue: ""
tags: [webmcp, observer]
status_history:
  - "2026-11-23 | created -> todo"
  - "2026-11-23 | todo -> in-progress | dispatched to isolated worker worktree"
---

# WebMCP observer refactor

Planning directory: [`TASKS/WIP/2026-11-23-webmcp-observer-refactor/`](../WIP/2026-11-23-webmcp-observer-refactor/) (`brainstorm.md`, `todos.md`).

## Desired outcome

Update Rook's WebMCP implementation across the Chrome observer and environment service so it accommodates the updated WebMCP `Tool` interface ([PR #348](https://github.com/webmachinelearning/webmcp/pull/348)), supports polyfilled pages alongside native `document.modelContext`, moves WebMCP tools out of SQLite into ephemeral in-memory live state (updated by diff and dropped on tab close, while still regenerating `webmcp/SKILL.md` for now), and removes `webmcp` capability acceptance from `/rook/environments/activate`.

## Related work

- [WebMCP multi-tab concurrent sessions](./webmcp-multi-tab-sessions.md) (deferred from this task)
- [Injectable WebMCP polyfill](./injectable-webmcp-polyfill.md) (decoupled parallel task)
- [WebMCP owner: most recently focused tab](./webmcp-owner-most-recent-focus.md)
- [Injectable userscripts fallback](./injectable-userscripts-fallback.md)
- [Remove database / in-memory environments](./remove-database-in-memory-environments.md)
- [Agent tail notices via host hooks](./agent-tail-notices-hooks.md)
