---
type: task
status: todo
board_order: 300
created: 2026-10-18
touched: 2026-10-18
source_issue: ""
tags: [environment-service, lifecycle, api]
status_history:
  - "2026-10-18 | created -> todo"
---

# Environment activity window

## Desired outcome

Replace the in-memory active set and garbage collector with a database-derived "recently activated" query. "Active" stops being state and becomes a time window over `last_activated_at`. Every visited environment, including ones with no artifacts, is tracked.

## Acceptance criteria

- [ ] No in-memory active set and no GC timer; `ENVIRONMENT_GC_RUN_PERIOD_SECONDS` removed.
- [ ] `GET /rook/environments` takes only `active_within_seconds` (default `ENVIRONMENT_ACTIVATION_TTL_SECONDS`) and `has_artifacts`; `active` and `inactive` removed. Results are most recently activated first and carry `last_activated_at`.
- [ ] Artifact-less environments are persisted on activation.
- [ ] Restart keeps recently activated environments active.
- [ ] Capability use (WebMCP call-tool and any other) is never gated on activation.
- [ ] `ENVIRONMENT_ACTIVATION_TTL_SECONDS` defaults to 1800.
- [ ] Client, Chrome panel, plugin skill/instructions, PRODUCT and ARCHITECTURE updated.

## Planning artifacts

Planning directory: `TASKS/WIP/2026-10-18-environment-activity-window/`

## Notes / activity

Decisions came from an orchestrator–user conversation, recorded in the brainstorm. Retention/pruning of artifact-less rows is deliberately deferred ("see how big of a problem it becomes").
