# Project agent instructions

Project-specific instructions for all agents working in this repository. Keep these concise, actionable, and consistent with `PRODUCT/` and `ARCHITECTURE/`.

## Invariants and conventions

- [Project rules, compatibility constraints, security/privacy requirements]

## Structure and architecture

- `PRODUCT/` and `ARCHITECTURE/` are authoritative, durable documentation of existing and planned behavior/architecture. Keep them terse and direct: no draft disclaimers, MVP framing, or planning questionnaires. Label future behavior without implying it is already implemented. Do not link from them into `TASKS/`; task artifacts are temporary. Tasks may link to product and architecture docs.

## Task system and harness

- Task system: Markdown task-directory adapter. Official task cards live in `TASKS/KANBAN/`; planning/progress artifacts in `TASKS/WIP/<task>/` (`brainstorm.md` + `todos.md`, both required before dispatch); completed artifacts in `TASKS/COMPLETE/`. Root `BACKLOG.md` is quick capture only. See the skill's [Markdown adapter](.agents/skills/software-factory/references/task-management/directory-of-markdown-docs.md).
- Worker mechanism: this repo runs under Pi with pi-subagents for delegation. The orchestrator provisions `<repo>/.worktrees/<task-name>` on branch `<task-name>` from clean, committed `main` and starts the worker there; workers never create worktrees. Validate pi-subagents launching into a pre-created worktree with dummy jobs before dispatching real work. See the skill's [Pi adapter](.agents/skills/software-factory/references/agent-harness/pi.md).

## Build and QA

Node >= 24 required (`service/package.json` engines). Service code lives in `service/`.

- Install: `cd service && npm install` (or `npm ci`)
- Run the service: `cd service && ROOK_HOME=/tmp/rook-home ROOK_PORT=7340 npm run dev` (dev, tsx) or `npm run build && ROOK_HOME=/tmp/rook-home ROOK_PORT=7340 npm start`. Binds loopback `127.0.0.1` only. Defaults: `ROOK_HOME=~/.rook`, `ROOK_PORT=7340`. `.env` file values (`ROOK_HOME`, `ROOK_PORT`, `LOG_LEVEL`) are honored; leading `~` in `ROOK_HOME` expands to the user home. Use an isolated temp `ROOK_HOME` for QA: `ROOK_HOME=$(mktemp -d /tmp/rook-qa-XXXXXX)`.
- Typecheck: `cd service && npm run typecheck`; build: `npm run build` (emits gitignored `dist/`).
- Tests: `cd service && npm test` (9 tests: HTTP/SQLite/filesystem integration via Fastify injection with temp homes, plus log redaction/rotation). Tests never touch `~/.rook`.
- QA walkthrough: start with a fresh temp `ROOK_HOME` and free loopback port, then plain HTTP: activate skills A+B + llms.txt + reminder + metadata → `GET /environments` (list) → `GET /environments/detail?environment_id=...` → read returned absolute paths → inspect `rook.sqlite` (`environments`, `artifacts` tables) → update only A (stale files disappear, B/reminder survive) → deactivate (list omits, files remain) → restart process (active empty, saved data/files survive) → reactivate → malformed/unsafe requests (400, no writes). See `TASKS/WIP/environment-service-1/outcome.md` for the recorded evidence.

## Logging and debugging

- Structured Pino JSON, rotating files under `ROOK_HOME/logs/service.log` (`10M` per file, `1d` interval, keep 5; `logSize`/`logMaxFiles` overridable for tests). `LOG_LEVEL` env (default `info`); stdout only when running via `main.ts`.
- Every request carries a `reqId`; all lifecycle/database/materialization entries carry `operation` + `outcome`. Correlate a failure: `grep '<reqId>' ROOK_HOME/logs/service.log`. Error stacks keep `at` frames only; messages are generic (`Operation failed; inspect operation and error code`) because parser/SQL/filesystem errors can echo private input.
- Redaction: request headers/bodies, URLs, capability/reminder contents, and metadata are censored (`[redacted]`). Verify with `grep -r '<secret-marker>' ROOK_HOME/logs/ || echo redacted`.
- Do not log capability/reminder contents, arbitrary metadata, credentials, or sensitive query values. Never expose secrets when pasting logs.

## Commands

- Run the project: `[command]`
- Run tests: `[command]`
- Other useful checks/data setup: `[command]`

## Logging and debugging

- [How to inspect useful logs and diagnose failures; do not expose secrets]

## QA — required

Describe how to operate and observe the actual product independently of the implementation. Include required environment/data, scripts or accessibility/test selectors, and visual verification steps. Passing tests or reviewing code alone is not product QA. If independent QA cannot be performed for a task, mark it blocked and report what is missing.

## When the orchestrator completes long tasks
If the orchestrator performs any task, including planning tasks that take longer than 10 tool calls in series, then if on the mac, use the `say` command to update the user. `say "<sentence about task status or the work just completed>`