---
type: task
status: todo
board_order: 7000
created: 2026-10-05
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Agent plugins — 1

Architecture: [Agent plugins](../../ARCHITECTURE/agent-plugins.md).
Future work backlog: [agent-plugins.md](../../BACKLOG/agent-plugins.md).

## This iteration

A basic host plugin with instructions for using Rook's environment API, starting with listing environments and reading exposed capability files. Select the first host and minimum setup during brainstorming; no implementation authorized.

Plugin instructions must tell agents not to enumerate the capability/reminder root directories. Discover active environments through the API and read returned paths; files can remain after deactivation and must not be treated as active merely because they exist.

Potential filesystem permission reinforcement (non-listable roots) needs evaluation; instructions alone are not access enforcement, and same-user permissions are not a sandbox.

## Logging

Use the host/runtime's standard logging facilities from the start; no custom logging framework. Cover setup, API calls, and failures in executable plugin code. For instruction-only plugins, document host diagnostics and Rook request IDs. Document where to inspect logs; avoid logging capability/reminder contents, metadata, and secrets. Verify failures are diagnosable without ad hoc logging.

## Planning to-dos

- [x] Agree host, scope, exclusions, acceptance criteria, and actual-agent QA. ~ Round 1 questions appended to brainstorm; awaiting user answers.
- [x] Create planning documents; populate todos only after the user declares brainstorming complete. ~ `TASKS/WIP/agent-plugins-1/brainstorm.md` + `todos.md` created; todos still template placeholders.
- [ ] Carry deferred functionality and additional hosts into the future card.

Related: [Environment service — 1](../COMPLETE/environment-service-1/environment-service-1.md).
