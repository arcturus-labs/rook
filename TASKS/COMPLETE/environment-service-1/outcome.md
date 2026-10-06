# Outcome: Environment service — 1 (candidate for review)

Branch: `environment-service-1`, base `db431fa`. Prior worker run left all 7 tests + typecheck green but no commit; this run preserved that candidate, added 2 logging tests, fixed a 4xx error-shape gap (unknown routes/methods now return the agreed `{error}` envelope), removed a dangling `qa` script, ran full independent HTTP QA, and updated `AGENTS.md`.

## What was built

- Local Fastify + TypeScript service in `service/` (Node >= 24): four endpoints (`POST /environments/activate`, `POST /environments/deactivate`, `GET /environments`, `GET /environments/detail`), real SQLite (`environments` + `artifacts` tables, migrations via `user_version`, transactions), reversible percent-encoded environment folders under `ROOK_HOME/{capabilities,reminders}`, raw skill YAML headers, active/inactive listing, restart-clears-active behavior, rotating redacted Pino logs under `ROOK_HOME/logs/`.
- Fixed internal artifact names: llms.txt → `llms.txt`, observer reminder → `AGENTS.md`, metadata → `metadata`. Observer writes are `personal=false` only; seeded personal rows are preserved and materialized separately. Personal authoring not exposed.
- Response examples: list → `{"web:example.com": [{"type": "skill", "path": "<home>/capabilities/web%3Aexample%2Ecom/alpha", "header": "name: alpha\n..."}]}`; detail → `{environment_id, capabilities: [{type, files|text, path}], reminders: [{name, personal, text, path}], metadata}`.
- `AGENTS.md` now records run/test/QA/logging commands, requirements, and redaction/filtering guidance.

## Validation (actual commands, all in this worktree)

- `cd service && npm run typecheck` → passed.
- `cd service && npm run build` → passed (then `dist/` removed; gitignored).
- `cd service && npm test` → 9/9 passed (7 inherited + 2 new logging tests: request-id correlation/redaction, rotation bounds).
- Independent running-product QA (real process, real HTTP, temp `ROOK_HOME=/tmp/rook-qa-G0D3Il`, loopback port 48731; `~/.rook` verified untouched via `find ~/.rook -newermt`):
  - Activate A+B + llms.txt + reminder + metadata → 204; list/detail returned expected shapes with absolute paths; files on disk verified (`alpha/{SKILL.md,helper.md,scripts/run.sh}`, `beta/SKILL.md`, `llms.txt`, `reminders/.../AGENTS.md`); SQLite `artifacts` rows verified (5 rows, all `personal=0`).
  - Update only A with changed file map → stale `helper.md`/`scripts/` gone, `new.md` present; B/reminder/metadata survived.
  - `capabilities: []` + `reminders: ""` → no update; `metadata: {}` → replaced to `{}`.
  - Deactivate → 204; default list `{}`; inactive list + detail return saved data; files retained.
  - Restart (kill + relaunch) → active `{}`; inactive/detail survive; reactivate → active again.
  - Malformed (`""` id) and unsafe (`../../escape`) payloads → 400 `{error:{code: INVALID_INPUT}}`, no unauthorized writes; unknown deactivate → 204; unknown detail → 404 `{error:{code: NOT_FOUND}}`.
  - Logs: failure entries carry `reqId` + `operation` + sanitized stack; `grep preferred-terminology logs/` empty (redacted); request-id grep shows full lifecycle (incoming → upsert → materialize → activate → completed).

## Changed files (new unless noted)

- `service/package.json` (modified: Node >= 24, scripts; `qa` placeholder removed)
- `service/tsconfig.json`, `service/app.ts`, `service/main.ts`, `service/config.ts`, `service/logging.ts`
- `service/datastore/sqlite.ts`, `service/repositories/artifacts.ts`
- `service/services/environment/{index,validation,files}.ts`, `service/services/repository/index.ts`
- `service/api/environments/index.ts`
- `service/tests/environments.test.ts`, `service/tests/logging.test.ts`
- `.gitignore` (modified: `node_modules/`, `dist/`), `AGENTS.md` (modified: Build/QA + Logging sections)
- `service/package-lock.json` (new)

## Residual risks / notes for reviewer

- Database↔filesystem is not atomic by design (documented): failed materialization retains SQLite rows for retry and clears active presence; concurrent-process SQLite contention relies on WAL + `busy_timeout=5000` (single local process assumed; cross-process races untested).
- `replaceSkill` backup/restore covers rename failure; a crash between renames could leave `.rook-*` temp entries — startup cleanup not implemented.
- Rotating-file-stream also writes a `service.log.txt` index file containing rotated filenames (no payload); rotation test accounts for it.
- `~/.rook` predates this task (real user data present); QA used temp homes and left it untouched — do not delete.
- STOP before merge/COMPLETE/worktree removal per task instructions; no push performed.
