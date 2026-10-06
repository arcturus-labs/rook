---
type: task
status: done
board_order: 6000
created: 2026-10-01
touched: 2026-10-06
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
  - "2026-10-06 | in-progress -> done"
---

# Rook client — 1

Future work: [rook-client-future](rook-client-future.md).

## Demo contribution (from demo-1)

Show the active website and its capabilities through list/detail API calls: list the active environment, open its detail, inspect capabilities/reminders/metadata. Read-only; ordering, search, approvals deferred.

Architecture: [Rook client](../../ARCHITECTURE/rook-client.md). Brainstorming complete; agreed [brainstorm](../WIP/rook-client-1/brainstorm.md) and [execution plan](../WIP/rook-client-1/todos.md). Workflow launched: `24de65b9-79aa-48fb-9c53-8afdabdae337` (workspace check → implementation). Worktree `.worktrees/rook-client-1`, branch `rook-client-1`, base `62a887c`. Parent owns shared bookkeeping; worker must stop for user show-me approval before merge.

Give the user a way to understand what Rook sees and does, inspect actual capability contents, and accept or reject capability access. Make relevant state-sharing and action permissions understandable without intruding on the user's existing application or agent experience. Automated safety review may help later but cannot guarantee safety or replace user authorization.

Use the environment service's `list_environments(active=true, inactive=false)` endpoint. Richer lookup such as search comes later. Start with a simple client UI listing active environments and their capabilities and reminders, not a chat app. Ordering and recently active environments can come later. Use Vite/React/TypeScript/Tailwind, served by Fastify at `/rook/client/`; poll the list every five seconds. Details are read-only snapshots. Approval workflows are deferred. Include port 7665, `/rook` API namespacing, shared configuration, and startup/seed scripts. Require TDD, Playwright QA, and user show-me approval before merge.

## Logging

Use the selected UI platform's standard logging/error facilities from the start. Cover startup, API failures, and rendering errors; retain backend request IDs for correlation. Document where to inspect logs. Exclude capability/reminder contents, arbitrary metadata, and secrets. Verify failures are diagnosable without ad hoc logging.

## Planning to-dos

- [x] Agree on this iteration's basic list/detail UI, exclusions, acceptance criteria, and product QA. ~ Four brainstorming rounds completed; execution checklist populated.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/rook-client.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Completion

Completed 2026-10-06 with user approval at both gates (first pass + revised UI). Outcome, final brainstorm/todos, full evidence, and reference mockups: [TASKS/COMPLETE/rook-client-1/](../COMPLETE/rook-client-1/outcome.md).

## Related work

- [Environment service — 1](environment-service-1.md)
- [Repository service — 1](repository-service-1.md)
- [Demo — 1](demo-1.md) will choose the smallest sufficient feedback/permission surface, not require a complete standalone application.
