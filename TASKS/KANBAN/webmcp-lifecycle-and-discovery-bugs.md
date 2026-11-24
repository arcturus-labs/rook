---
type: task
status: todo
board_order: 4452
created: 2026-11-24
touched: 2026-11-24
source_issue: ""
tags: [bug, webmcp, environment-service, chrome-observer]
status_history:
  - "2026-11-24 | created -> todo"
---

# WebMCP lifecycle, skill-path collision, and page-status bugs

Captured together at the user's request; may be split during implementation planning. Not planned or dispatch-ready. Findings are from current-source inspection; reproduce each independently before fixing it.

## Bugs

### 1. Generated WebMCP files can survive a service restart

Startup cleanup in `service/services/environment/index.ts` (`purgeLegacyWebMcp`) removes generated trees only for identities returned by persisted WebMCP-row cleanup. Live sessions do not persist those rows. An abrupt stop can therefore leave `webmcp/SKILL.md` on disk even though restart correctly forgets the live catalog. An agent retaining the path can read obsolete definitions.

- Reproduce with a live session that has never persisted a WebMCP artifact, abrupt service termination, and restart without observer reconnection.
- Ensure stale generated files are not exposed after restart, without deleting authored skills or changing static-artifact persistence.

Relevant code: `service/app.ts`, `service/services/environment/files.ts`, `service/repositories/artifacts.ts`, `service/services/webmcp/gateway.ts`.

### 2. Generated WebMCP paths collide with authored skills

Live `webmcp/SKILL.md` uses the ordinary skill namespace without collision protection. Materialization can overwrite an authored skill named `webmcp`; release/disconnect cleanup can remove its directory. AppleScript path collision checks do not cover this case.

- Define a collision-safe generated namespace or explicit rejection policy during planning.
- Cover both arrival orders (authored skill first and live tools first), updates, final-tool removal, release/disconnect, and startup cleanup.
- Preserve authored contents and personal artifacts throughout; do not fix stale-file cleanup by deleting ordinary skill directories indiscriminately.

Relevant code: `service/services/environment/files.ts` (`path`, `validate`, `removeWebMcp`), `service/services/environment/index.ts`, `service/services/webmcp/gateway.ts`.

### 3. Chrome presence and owner election disagree on successful page loads

`observers/chrome/src/worker.ts` focused-presence reporting permits recorded 200/304 responses, while `webmcp-owner.ts` owner eligibility accepts all 2xx/304. A successfully loaded page returning another 2xx can be eligible for tools but absent from ordinary observation.

- Unify the successful-load policy for focused presence and WebMCP eligibility.
- Verify representative non-200 2xx, 200, 304, failed/pending loads, and completed pages without a response record.

Relevant code: `observers/chrome/src/worker.ts`, `core.ts`, `webmcp-owner.ts`.

## Acceptance and product verification

- Regression tests reproduce all three bugs and verify the agreed fixes.
- Independently verify real service restart cleanup, preservation of an authored same-name skill, and Chrome observation/ownership on a fixture returning a representative non-200 2xx response.
- Use an isolated home and nonproduction port; leave production data untouched.
- Record observable evidence in the implementation plan/outcome. Update durable docs only where the resulting contract changes; keep bug tracking in this card.
