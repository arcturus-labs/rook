# Service component evidence

Worktree/branch verified before edits: environment-lifecycle-1 at the assigned path. Read AGENTS, task card, brainstorm, todos, service architecture, repositories, lifecycle/config/logging and failure tests. Only service and this section's task evidence changed. Seed prose unchanged.

## Observed TDD sequence

Commands below ran from `service/`, Node v26.4.0. Each focused RED preceded its implementation.

1. `npx tsx --test --test-name-pattern='successful activation bookkeeping' tests/environments.test.ts`: RED `no such column: last_activation_requested_at`. Added schema v2 and repository atomic timestamp/count update after materialization. GREEN with pattern `successful activation bookkeeping|materialization failure`: 2/2. SQL trigger exercises final metadata-write failure for new and active IDs; saved reminders remain retrievable. Regression assertions verify failed materialization leaves metadata unchanged.
2. `npx tsx --test --test-name-pattern='periodic GC|deactivation route is absent' tests/environments.test.ts`: RED active ID remained after persisted timestamp expired; removed route returned 204 instead of 404. Added repository timestamp lookup, strict `elapsed > TTL` GC, readiness interval/close cleanup, removed route/method. Same command GREEN 2/2. Mock time tests exact TTL, refresh, repository mutation, expiry, subsequent session count, retained files, and timer shutdown. Restart test checks count increments after empty startup.
3. `npx tsx --test --test-name-pattern='lifecycle settings' tests/config.test.ts`: RED undefined instead of 600. Added settings/validation and exclusive missing-file creation. `npx tsx --test tests/config.test.ts`: GREEN 3/3, later 4/4 with parallel-process creation regression. Existing custom YAML preserved byte-for-byte. Environment > dotenv > YAML tested. Defaults are comments; existing files untouched.
4. `npx tsx --test tests/logging.test.ts`: RED missing environment ID and presence markers. Added diagnostic-only sanitization, session_start/refresh and expiry ID logging. Initial implementation still failed expected sanitized ID; corrected and GREEN 3/3. Added nested `web:https://user:password@...` regression: focused RED credential marker leaked, corrected sanitization, GREEN 3/3. Credential/query/fragment content excluded; ID paths retained. General body/content redaction unchanged.

Regression update: first `npm test` yielded 16 pass / 4 failures: obsolete deactivate expectations and script tests expecting config reads not to create homes. Replaced with expiry/404 checks and commented-settings existence checks (all simulated production paths are inside temporary homes). No endpoint compatibility. Final full `npm test`: 21/21 passed. After nested-URL correction logging 3/3, typecheck/build passed again.

## Validation

- `npm ci`: passed, 0 vulnerabilities.
- `npm test`: passed, 21 tests including isolated managed-script start/seed/restart/stop.
- `npm run typecheck`: passed (includes script TypeScript).
- `npm run build`: passed.
- `git diff --check`: passed.
- Config tests use temporary homes. HTTP unit tests use injection; script tests use allocated ports and temporary HOME/ROOK_HOME. No live database reset or production service operations.

## Adoption/integration notes

Schema v1 is deliberately rejected; no migration/backfill. Before adopting, stop the selected service, explicitly remove only its `rook.sqlite`, `rook.sqlite-wal`, `rook.sqlite-shm` if present, then reload observers/reseed as appropriate. This deletes saved database artifacts; ensure anything important is preserved first. Startup error gives reset guidance and never deletes databases. Integration owns durable docs/reset instructions and other components.

Configuration reads now create the missing commented settings file, including command preflight/config reads. Existing files are not rewritten. GC metadata is database-only and never restores active presence. Artifact save and filesystem materialization are intentionally not rolled back if the final bookkeeping write fails.

No cross-component observer/client/plugin changes or user prompt approval claimed. Mandatory final prompt review remains outstanding. Extremely large positive GC periods remain subject to Node timer range limits; normal documented defaults and tested positive-second values are covered.
