# Project agent instructions

Project-specific instructions for all agents working in this repository. Keep these concise, actionable, and consistent with `PRODUCT/` and `ARCHITECTURE/`.

## Software practices

- The `software-factory` skill owns workflow guidance: planning, task tracking, delegation, worktrees, and integration. Follow it alongside this project's substantive constraints. Honor explicit [user-directed workflow](.agents/skills/software-factory/SKILL.md#user-directed-workflow) exceptions; they do not waive safety, privacy, or unrelated project constraints.
- Keep `.agents/skills/software-factory` symlinked and gitignored, never vendored. Commit skill edits only in the repository where the skill actually lives.

## Structure and architecture

- `PRODUCT/` and `ARCHITECTURE/` are authoritative, durable documentation of existing and planned behavior/architecture. Keep them terse and direct: no draft disclaimers, MVP framing, or planning questionnaires. Label future behavior without implying it is already implemented. Do not link from them into `TASKS/`; task artifacts are temporary. Tasks may link to product and architecture docs.

## Task system and harness

- Task system: Markdown task-directory adapter. Official task cards live in `TASKS/KANBAN/`; when the user asks to plan a task, create `TASKS/PLANNING/<task>/` (named after the task, undated) with `brainstorm.md` + `todos.md` (both required before dispatch) and mention that directory in the official task item immediately (markdown card, GitHub issue, or wherever it lives); at dispatch, `git mv` it to `TASKS/WIP/YYYY-MM-DD-<task>/` using the dispatch date, update the path in the documents and the task item, and keep that name when archived to `TASKS/COMPLETE/`. Root `BACKLOG/` is quick capture only: `GENERAL.md` plus one file per component for deferred, not-dispatch-ready ideas. See the skill's [Markdown adapter](.agents/skills/software-factory/references/task-management/directory-of-markdown-docs.md).
- `.agents/skills/software-factory` is a **template skill**: a symlink into a worktree branch of the separate `agent-skills` repo, not a file tracked by this repo. Editing it in place is expected when project work reveals an improvement, but committing it requires the `creating-and-managing-personal-skills` skill's procedure (resolve the symlink, commit against that worktree branch with a Change/Context/Rationale message) — never a plain commit in this repo, and never a `git merge` of that branch into its main.
- Worker mechanism: this repo runs under Pi with pi-subagents for delegation. Under the default workflow, the orchestrator provisions `<repo>/.worktrees/<task-name>` on branch `<task-name>` from clean, committed `main` and starts the worker there; workers never create worktrees. Launching into a pre-created worktree is validated: the child reports the correct branch, reads `AGENTS.md`, and writes only inside its worktree while the main checkout stays clean. See the skill's [Pi adapter](.agents/skills/software-factory/references/agent-harness/pi.md).
- **Dispatch constraint: run `claude-bridge/*` children with `async: true`.** Claude models work fine for subagents, but only as background children. Foreground children (`async: false`) are sessions inside the parent Pi process and never load ambient extensions, so pi-claude-bridge is absent, its `before_agent_start`/`turn_start` hooks never fire, the child's prompt is never recorded, and the provider then refuses the turn with `prompt-capture: no capture for this ... system prompt`. Background children run in the detached runner process and do load ambient extensions, so the bridge records and resolves their prompts normally. Agent and `systemPromptMode` are irrelevant; foreground-vs-background is the whole difference. Diagnostics: `~/.pi/agent/claude-bridge-diag.log`.
- Verified working: `worker` on `claude-bridge/claude-opus-5` and `claude-bridge/claude-haiku-4-5`, async, launched into a pre-created worktree — correct branch, full bash, `AGENTS.md` auto-injected, writes confined to the worktree, main checkout untouched.
- For a blocking (`async: false`) child, pass an explicit non-bridge model such as `openai-codex/gpt-6-sol`. `auth.json` holds only `openai-codex` and `supergrok`, so every `openrouter/*` model appears in the registry but fails with HTTP 402.
- Native children receive `AGENTS.md` automatically. The `external-cli` agents (`claude-code`, `claude-code-writer`) do **not**: they get only cwd, branch, and recent commit subjects, are async-only, and have no bash — so they cannot run tests or builds. Prefer native `worker` children for implementation work.
- Async children do not need `bg_wait`; Pi delivers a native completion notification.
- If `subagent` is missing from the session, call `subagents_enable`; the tool surfaces on a later turn, not immediately.

## Build and QA

Node >= 24 required (`service/package.json` engines). Service code lives in `service/`.

Product verification is mandatory for every task; tests and code review alone are not product QA. Record representative journeys and observable results in the task plan. If independent verification is unavailable, report the task blocked and what is missing. A user-attended walkthrough is optional; for large tasks ask whether one is wanted, and when requested record an explicit approval gate before integration. See [quality assurance](.agents/skills/software-factory/references/quality-assurance.md).

- Root [`scripts/`](scripts/README.md) is the run/seed/QA command index. `scripts/run.sh` honors resolved settings (defaults are production); `stop` only stops its selected owned instance. Always set an isolated home and nonproduction port for demos, e.g. `ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665 scripts/run.sh`, then the same overrides for `scripts/seed.sh` and stop. Never seed normal `~/.rook` or port 7665.
- Service: `cd service && npm ci && npm test && npm run typecheck && npm run build`. Tests use temporary homes, including script lifecycle/isolation tests. Node >=24.
- Client: `cd client && npm ci && npm run typecheck && npm run build`; Chromium setup: `npx playwright install chromium`. From root `scripts/qa.sh` runs Playwright against an isolated real service, retaining QA home/logs. Tests cover every view, plaintext content, polling, restart/outage recovery and privacy-safe diagnostics.
- UI: `/rook/client/`; APIs: `/rook/environments` (array of `{environment_id, last_activated_at, capabilities}`, newest first; optional `active_within_seconds` and `has_artifacts`), `/rook/environments/detail`, `/rook/environments/activate`. No deactivation route and no old-route compatibility. Loopback only; 1 MiB JSON bodies.
- Presence is a window over the persisted `last_activated_at` (no in-memory active set, no GC), so restart keeps recent rows and anything outside the window stays readable and callable. Schema v5 has no migration path: an older database fails with the reset instructions.
- Configuration: actual env > root `.env` > `ROOK_HOME/config/settings.yml` > defaults (`~/.rook`, port 7665, info, activity window 1800s). YAML supports ROOK_PORT/LOG_LEVEL/ENVIRONMENT_ACTIVATION_TTL_SECONDS (positive whole seconds within the Node timer range); missing `settings.yml` is created with commented defaults. Observer period is `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60s, 30s alarm minimum) in extension storage. See [service configuration](ARCHITECTURE/environment-service.md#configuration).
- QA: seed → browse list/detail → inspect skill header/file accordions, llms.txt, reminders and metadata → activate while list is open → stop/restart (retained rows plus error banner, recovery with presence intact) → restart with a one-second `ENVIRONMENT_ACTIVATION_TTL_SECONDS` to see the list empty while detail still answers → reseed. Details do not poll. Use semantic Playwright role/name locators. Keep production data/port untouched.

## Logging and debugging

- Structured Pino JSON, rotating files under `ROOK_HOME/logs/service.log` (`10M` per file, `1d` interval, keep 5; `logSize`/`logMaxFiles` overridable for tests). `LOG_LEVEL` env (default `info`); stdout for direct startup; managed scripts keep normal logs in rotating files. Browser diagnostics are in DevTools Console (`rook.client`); `x-request-id` correlates HTTP errors with backend logs.
- Every request carries a `reqId`; all lifecycle/database/materialization entries carry `operation` + `outcome`. Correlate a failure: `grep '<reqId>' ROOK_HOME/logs/service.log`. Error stacks keep `at` frames only; messages are generic (`Operation failed; inspect operation and error code`) because parser/SQL/filesystem errors can echo private input.
- Redaction: request headers/bodies, URLs, capability/reminder contents, and metadata are censored (`[redacted]`). Verify with `grep -r '<secret-marker>' ROOK_HOME/logs/ || echo redacted`.
- Do not log capability/reminder contents, arbitrary metadata, credentials, or sensitive query values. Never expose secrets when pasting logs.

## Spoken progress reports

On macOS, only the orchestrator uses `say`, not workers. After roughly ten internal tool/thinking turns since the latest user message, speak a short status phrase; space further updates about ten internal turns apart during longer stretches. A new user message resets the interval. Also announce completed worker work and blockers the orchestrator cannot resolve. Use `say "<repo short name>: <brief status>"`, not lengthy narration. See the skill's [orchestrator reference](.agents/skills/software-factory/references/orchestrator.md#spoken-progress-reports).

## Etc.
If the user refers to Old Rook, then this is what he is talking about: /Users/johnberryman/projects/github/arcturus-labs/old-rook. This was an earlier similar project to build an environment-aware environment-capable agent. Sometimes the user will ask you to look to it for examples and inspiration, but you should never copy. chunks out of that code base without making sure that it corresponds to the user's wishes, because there are also several very bad patterns in that code base that we will want to avoid.