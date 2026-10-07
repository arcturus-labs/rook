---
type: task
status: todo
board_order: 5500
created: 2026-10-07
touched: 2026-10-07
source_issue: ""
tags: []
status_history:
  - "2026-10-07 | created -> todo"
---

# Rename repository service to artifact service — 1

Rename everything called "repository" (service, docs, code paths, task cards) to "artifact", where artifact is the umbrella term for capabilities of various types, reminders, and metadata.

## Scope

- `ARCHITECTURE/repository-service.md` → `artifact-service.md`; update `ARCHITECTURE/README.md` and all cross-links.
- `service/services/repository/` → artifact path; keep the persistence `service/repositories/` layer name only if it genuinely describes database access (decide during planning; the collision is part of why we rename).
- `TASKS/KANBAN/repository-service-1.md` and `repository-service-future.md` → artifact names; update all cards linking to them.
- `PRODUCT/README.md` component list.
- Supsersedes the "consider renaming" bullet in repository-service-1 planning; that card's scope is otherwise unchanged.

## Exclusions

- No behavior change. No API renames unless the paths contain "repository" (list them in planning first).
- Do not merge with artifact-service-1 scoping; this is a pure rename.

## Acceptance

- `grep -ri repository` shows only legitimate hits (persistence layer, if kept, plus historical COMPLETE artifacts which stay untouched).
- Service tests, typecheck, build green.
