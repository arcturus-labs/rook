---
type: task
status: todo
board_order: 4461
created: 2026-11-24
touched: 2026-11-24
source_issue: ""
tags: [artifacts, refactoring]
status_history:
  - "2026-11-24 | created -> todo"
---

# Rename capabilities to artifacts

Not planned, not dispatch-ready.

## Desired outcome

Rename “capabilities” to “artifacts” everywhere it is the same concept (observer capability discovery, service API/validation, storage/repository, materialization, client, plugins, docs, seed data, tests), aligned with the storage layer’s existing `Artifact`/`ArtifactType` concept and [BACKLOG/GENERAL.md](../BACKLOG/GENERAL.md).

## Notes

- Rook’s internal storage model (`service/repositories/artifacts.ts`, `SavedArtifacts`, per-type `artifactHandlers`) already calls these artifacts (`agents_md`, `applescript`, `skill`, `llms_txt`, `webmcp`, `reminder`, `metadata`); the word “capability” infects 60+ other files.
- Decide scope (service field names, filesystem layout `capabilities/` → `artifacts/`, client UI labels, observer modules, plugin instructions) so the MCP server task can build on a single naming model. Deferred from the MCP server planning.
- Do not change runtime semantics; pure rename/reorganization task with coordinated test/data updates.
