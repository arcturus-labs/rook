---
type: task
status: done
board_order: 300
created: 2026-10-18
touched: 2026-10-18
source_issue: ""
tags: [environment-service, lifecycle, api]
status_history:
  - "2026-10-18 | created -> todo"
  - "2026-10-18 | todo -> done"
---

# Environment activity window

## Desired outcome

Replace the in-memory active set and garbage collector with a database-derived "recently activated" query. "Active" stops being state and becomes a time window over `last_activated_at`. Every visited environment, including ones with no artifacts, is tracked.

## Acceptance criteria

- [x] No in-memory active set and no GC timer; `ENVIRONMENT_GC_RUN_PERIOD_SECONDS` removed.
- [x] `GET /rook/environments` takes only `active_within_seconds` (default `ENVIRONMENT_ACTIVATION_TTL_SECONDS`) and `has_artifacts`; `active` and `inactive` removed. Results are most recently activated first and carry `last_activated_at`.
- [x] Artifact-less environments are persisted on activation.
- [x] Restart keeps recently activated environments active.
- [x] Capability use (WebMCP call-tool and any other) is never gated on activation.
- [x] `ENVIRONMENT_ACTIVATION_TTL_SECONDS` defaults to 1800.
- [x] Client, Chrome panel, plugin skill/instructions, PRODUCT and ARCHITECTURE updated.

## Planning artifacts

Archived with this card in `TASKS/COMPLETE/2026-10-18-environment-activity-window/`: [brainstorm](brainstorm.md), [todos](todos.md), [outcome](outcome.md).

## Notes / activity

Decisions came from an orchestrator–user conversation, recorded in the brainstorm. Retention/pruning of artifact-less rows is deliberately deferred ("see how big of a problem it becomes") and captured in `BACKLOG/environment-service.md`.

Completed 2026-10-18 and merged into local `main`; nothing pushed. The user must stop the service and delete `~/.rook/rook.sqlite*` — schema v5 has no migration. See [outcome](outcome.md).
