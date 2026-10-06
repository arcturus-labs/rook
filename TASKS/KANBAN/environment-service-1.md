---
type: task
status: done
board_order: 3000
created: 2026-10-01
touched: 2026-10-06
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
  - "2026-10-05 | todo -> in_progress"
  - "2026-10-06 | in_progress -> done"
---

# Environment service — 1

Complete. Implementation branch merged as `2fcee26`; worker branch and worktree removed. No remote push.

- Commits: `3de4428` implementation, `31c5b86` review fixes.
- 9/9 tests, typecheck, build green; independent running-product QA recorded.
- Review verdict: OK with notes; all five P2 fixes applied.

Architecture: [Environment service](../../ARCHITECTURE/environment-service.md).
Completed: [brainstorm](../COMPLETE/environment-service-1/brainstorm.md) · [todos](../COMPLETE/environment-service-1/todos.md) · [outcome](../COMPLETE/environment-service-1/outcome.md), including a hands-on server walkthrough.
Future work: [environment-service-future](environment-service-future.md).

## This iteration

- Local TypeScript service using Node.js, Fastify, and HTTP/JSON; active presence in memory. SQLite persistence of capabilities, reminders, and metadata now included; agreed environment/artifact schema and upsert semantics.
- Minimal working activate, deactivate, list, and get-environment endpoints.
- Activation accepts environment ID, optional capabilities, reminders, and metadata; observer source removed. Incoming artifacts are upserted; omitted values, empty capability arrays, and empty reminders leave saved artifacts unchanged. Deactivation removes active presence but retains exposed files and saved content.
- Multiple agent skills and/or llms.txt; reminders behave like AGENTS.md. Expose files under `ROOK_HOME/{capabilities|reminders}`; no session/agent arguments. Use reversibly encoded environment folders and contained skill-file paths.
- Listing returns capability summaries, full skill YAML headers, and filesystem locations. Get returns full capabilities, reminders, and metadata.
- No capability/reminder edit or write endpoint. Activation can supply content; subsequent editing is a separate concern.
- Real persistence replaces the earlier empty-stub-only scope. Coordinate this minimal database path with repository-service-1; advanced repository behavior, inactivity timeout, and environment offers remain separate work. Restart retains SQLite/files but clears active IDs. Inactive listing queries saved environments outside the active set; get supports any saved environment. Use reversible ID encoding for folders. Unified artifacts are keyed by environment/type/name/personal; observer writes are nonpersonal. Get returns reminders as an array of named text/path records.
- Verify through automated tests and a running API walkthrough.

## Logging

Use Fastify's built-in Pino structured logging from the start. Cover startup/shutdown, request IDs, request results/timing, activation/deactivation, database and file operations, and errors with stack/context. Rotating structured JSON files under `ROOK_HOME/logs/`, configurable log level, and documented filtering commands; follow [shared logging guidance](../../ARCHITECTURE/logging.md). Do not log capability/reminder contents, arbitrary metadata, credentials, or sensitive URL query data. Verify a failed operation is diagnosable without adding ad hoc logs.

## Planning to-dos

- [x] Complete brainstorming; agree scope, exclusions, schemas, acceptance criteria, and product QA. ~ Six rounds resolved; latest agreement recorded in brainstorm.
- [x] After the user declares brainstorming complete, populate the execution plan for this iteration. ~ Ordered TDD slices and running-product QA in todos.md.
- [x] Carry deferred additions into the future card; reconcile architecture with agreed decisions. ~ Artifact schema and reminder-array response documented.

## Related work

- [External observers — 1](external-observers-1.md)
- [Repository service — 1](repository-service-1.md)
- [Agent plugins — 1](agent-plugins-1.md)
- [Rook client — 1](rook-client-1.md)
- [Demo — 1](demo-1.md)
