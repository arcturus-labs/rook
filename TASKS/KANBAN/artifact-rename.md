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

# Rename repository service to artifact service

One-off cross-cutting task, not a component iteration; no `-1` suffix and no companion `-future` card.

Rename everything called "repository" (service, docs, code paths, task cards) to "artifact", where artifact is the umbrella term for capabilities of various types, reminders, and metadata. Capabilities themselves span agent skills, `llms.txt`, MCP servers, and potentially A2A agent cards and other agents.

This is not a find-and-replace. Prose must read naturally in the new parlance, not merely substitute a word. Artifact does not need to be redefined at every mention; it needs to make sense everywhere.

Planning: agreed [brainstorm](../WIP/artifact-rename/brainstorm.md) and [execution plan](../WIP/artifact-rename/todos.md). Brainstorming complete; dispatch-ready.

## Settled terminology

- **Artifact** is the umbrella; its kinds are **capability**, **reminder**, and **metadata**.
- **Capability** covers agent skills, `llms.txt`, MCP servers, A2A agent cards, and other agents.
- "Reminders/memories" unifies behind **reminder**.
- Artifact ownership reads **personal** vs **public**, replacing "publisher" and "nonpersonal" in prose. No schema change; the `personal` column stays.
- The persistence layer keeps its name: `service/repositories/`, class `ArtifactRepository`. The business component moves to `service/services/artifact/`.

## Scope

- `ARCHITECTURE/repository-service.md` → `artifact-service.md`; update `ARCHITECTURE/README.md` and all cross-links.
- `service/services/repository/` → `service/services/artifact/`; the persistence `service/repositories/` layer keeps its name, since it genuinely describes database access.
- `TASKS/KANBAN/repository-service-1.md` and `repository-service-future.md` → artifact names; update all cards linking to them.
- `PRODUCT/README.md` component list.
- Add a project vocabulary document under `PRODUCT/` defining the shared terms (environment, artifact, capability, reminder, metadata, observer, and the rest). This rename is the occasion for settling the whole project's parlance.
- Supersedes the "consider renaming" bullet in repository-service-1 planning; that card's scope is otherwise unchanged.

## Exclusions

- No behavior change, no schema change. No API renames: no route path, table, or column contains "repository".
- Do not merge with artifact-service-1 scoping; this is a pure rename plus the vocabulary document.

## Acceptance

- Remaining `repository` hits are only legitimate ones: the persistence layer, Git-sense usage such as "repository root", and historical `TASKS/COMPLETE/` artifacts, which stay untouched.
- Vocabulary document exists in `PRODUCT/` and agrees with `ARCHITECTURE/`.
- Service tests, typecheck, build green.
- Changed prose reads naturally on a straight read-through, not merely word-substituted.

## Gates

No user show-me QA gate on this task. Checks green, then a quick local merge.
