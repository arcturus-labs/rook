---
type: task
status: todo
board_order: 6000
created: 2026-10-01
touched: 2026-10-04
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Rook client

Starter design: [Rook client](../../ARCHITECTURE/rook-client.md). MVP needs discussion before implementation.

Give the user a way to understand what Rook sees and does, inspect actual capability contents, and accept or reject capability access. Make relevant state-sharing and action permissions understandable without intruding on the user's existing application or agent experience. Automated safety review may help later but cannot guarantee safety or replace user authorization.

Use the environment service's `list_environments(active=true, inactive=false)` endpoint. Richer lookup such as search comes later. Start with a simple client UI listing active environments and their capabilities and reminders, not a chat app. Ordering and recently active environments can come later. UI technology, update transport, and approval workflows remain open.

## Planning to-dos

- [ ] Agree on the Rook client MVP and create a separate implementation task describing its scope, exclusions, acceptance criteria, and product QA expectations.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/rook-client.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service](environment-service.md)
- [Repository service](repository-service.md)
- [Define first demo](define-first-demo.md) will choose the smallest sufficient feedback/permission surface, not require a complete standalone application.
