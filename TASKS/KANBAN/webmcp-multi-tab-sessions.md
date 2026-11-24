---
type: task
status: todo
board_order: 4456
created: 2026-11-23
touched: 2026-11-23
source_issue: ""
tags: [webmcp, observer, environment-service]
status_history:
  - "2026-11-23 | created -> todo"
---

# WebMCP multi-tab concurrent sessions

Not planned, not dispatch-ready.

## Desired outcome

Support multiple concurrently open browser tabs that share the same normalized `environment_id` (for example, two YouTube tabs `https://www.youtube.com/watch?v=oZouZQQWRyI` and `https://www.youtube.com/watch?v=bOlP-OwKWFE`, which both normalize to `web:www.youtube.com/watch`), so agents can see, distinguish, and invoke WebMCP tools on a specific live tab instead of only a single elected owner per environment.

## Notes

- Because normalized `web:` environment IDs strip query strings and represent URL paths rather than tab instances, two tabs of the same page currently collide on one `environment_id` and only one elected document owns WebMCP.
- Interim single-owner mitigation: [webmcp-owner-most-recent-focus.md](./webmcp-owner-most-recent-focus.md) (most recently focused tab wins).
- This task addresses the full concurrent case: per-tab live sessions carrying full URL, page title, and a session/tab handle (avoiding confusing UUIDs baked directly into tool names, unlike approaches that append UUIDs to tool definitions; see prior note `codex://threads/01a1e592-1506-7f70-9635-e50c4a58fca9`).
- Decide how multi-tab sessions surface in environment list/detail APIs, Rook client UI, and agent tool invocation (or the future Rook MCP server).
- Deferred from [webmcp-observer-refactor.md](../COMPLETE/2026-11-23-webmcp-observer-refactor/webmcp-observer-refactor.md).
