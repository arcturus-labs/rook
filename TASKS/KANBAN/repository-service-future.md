---
type: task
status: todo
board_order: 9000
created: 2026-10-05
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Repository service — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [repository-service-1](repository-service-1.md).
Architecture: [Repository service](../../ARCHITECTURE/repository-service.md).

## Future candidates

- Capture items excluded while scoping iteration 1: richer approval/version handling, additional capability types, and personal-content editing.
- Personal authoring: add capabilities and reminders to an environment through files. Candidate skill path: `ROOK_HOME/capabilities/<environment>/personal/<skill>/SKILL.md`; reminder layout to define.
- Explore file-based write-back, potentially watchers; no capability/reminder edit API selected.
- Persist temporary/permanent accept/reject decisions for [environment offers](environment-service-future.md#environment-offers) through the repository layer to SQLite. Define temporary-decision expiry when scoped.
- Store content hashes for every capability type; skill hashes cover the complete skill contents. Compare incoming versions at item granularity so only changed capabilities need renewed approval.
- Coordinate reminder decisions/versioning with environment offers, and expose approval status for the Rook client.
- Retained inactive environments/history: clarify meaning and ownership before scheduling. Working direction: persist only environments with attached artifacts (see environment-service-future); artifact-less activations are not durable records.

Saved-content integration into the environment service belongs to iteration 1, not an unspecified later task.
