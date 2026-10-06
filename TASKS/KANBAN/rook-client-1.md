---
type: task
status: todo
board_order: 6000
created: 2026-10-01
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Rook client — 1

Future work: [rook-client-future](rook-client-future.md).

Starter design: [Rook client](../../ARCHITECTURE/rook-client.md). MVP needs discussion before implementation.

Give the user a way to understand what Rook sees and does, inspect actual capability contents, and accept or reject capability access. Make relevant state-sharing and action permissions understandable without intruding on the user's existing application or agent experience. Automated safety review may help later but cannot guarantee safety or replace user authorization.

Use the environment service's `list_environments(active=true, inactive=false)` endpoint. Richer lookup such as search comes later. Start with a simple client UI listing active environments and their capabilities and reminders, not a chat app. Ordering and recently active environments can come later. UI technology, update transport, and approval workflows remain open.

## Logging

Use the selected UI platform's standard logging/error facilities from the start. Cover startup, API failures, and rendering errors; retain backend request IDs for correlation. Document where to inspect logs. Exclude capability/reminder contents, arbitrary metadata, and secrets. Verify failures are diagnosable without ad hoc logging.

## Planning to-dos

- [ ] Agree on this iteration's basic list/detail UI, exclusions, acceptance criteria, and product QA. Carry deferred work into the future card.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/rook-client.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service — 1](environment-service-1.md)
- [Repository service — 1](repository-service-1.md)
- [Demo — 1](demo-1.md) will choose the smallest sufficient feedback/permission surface, not require a complete standalone application.
