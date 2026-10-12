# Integration evidence — environment lifecycle

Component commits: service `3f24a2c`, observer `d961cc6`, plugins `0913dea`.
This handoff: client/tests + scripts + PRODUCT/ARCHITECTURE/AGENTS.md docs.

## TDD slices (red → green)

1. **Client deactivation fixtures**: RED was pre-existing — `scripts/qa.sh`
   (12 tests: 11 passed, 1 failed) failed on the untouched
   `revision.spec.ts` with `Error: run is not defined` because my first edit added
   `run()`/`seed()` calls without importing the helpers. GREEN after adding the
   `execFileSync` helpers: full `scripts/qa.sh` 12/12 passed.
2. **Service/observer/plugin suites**: verified green, not just final results —
   service 21/21, observer 16/16 (incl. real-service e2e), Pi extension 1/1,
   fixture-site 1/1, client typecheck + build clean. No integration fix weakened
   an assertion: deactivation-dependent fixtures were replaced with restart-based
   expiry-contract coverage (presence empties, saved detail/files persist).

## Validation commands (all isolated; production ~/.rook:7665 untouched)

- `cd service && npm test` — 21/21 pass; `npm run typecheck`, `npm run build` — pass.
- `cd observers/chrome && npm test` — 16/16 pass; `npm run typecheck`, `npm run build` — pass.
- `PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs` — 1/1 pass;
  `tsc -p plugins/pi/tsconfig.json` — pass.
- `cd client && npm run typecheck`, `npm run build` — pass.
- `bash scripts/qa.sh` — 12/12 Playwright pass (isolated temp home + free port,
  evidence retained under `/tmp/rook-client-qa-*`, since cleaned).
- Manual isolated product QA (`ROOK_HOME=/tmp/rook-lifecycle-qa`, port 17891;
  GC home `/tmp/rook-gc-qa`, port 17892; both removed after):
  - seed → 3 active; restart → `{}` active, no replay; inactive detail + files survive.
  - Reactivation after restart: `web:docs.example.test` session count 1 → 2.
  - Short-TTL home (TTL 2s / GC 1s): active → `{}` after ~4s; detail/reminder
    survive; `environment.expire` with `environmentId` in service log.
  - Logs: 4× `presence: session_start`, no secrets; `0300` roots deny `ls`
    (expected accident barrier); commented `settings.yml` auto-created.

## Docs

- New `PRODUCT/environments.md` (concept, hierarchy, attachments, agent
  API/filesystem access, lifecycle; future location/event examples labeled).
- Vocabulary: activation/expiry replaces activation/deactivation; added
  materialization (producing agent-readable files, not presence).
- ARCHITECTURE: `environment-service.md` (settings incl. commented-YAML creation,
  v2 schema + reset rule, GC semantics, no deactivate route), `external-observers.md`
  (activation-only observer, `probe_and_report`, alarms, no cache/history),
  `agent-plugins.md` (shared persistent guidance), `platform.md` (ID-logging
  exception), `README.md` + `artifact-service.md` (terminology).
- `AGENTS.md` (API list, QA flow), `scripts/README.md` (v2 reset, observer reload).
- No durable links into TASKS.

## Residual limitations

- Observer e2e covers single-focus activation; periodic alarm re-observation and
  in-flight completion are unit/static-contract covered (browser alarm timing is
  not deterministically testable in CI).
- Extremely large positive GC periods remain subject to Node timer range limits.
- Mandatory user prompt review (`agent-instructions-review.md`) is parent-owned
  and still pending — completion gate, not claimed here.
