# Project agent instructions

Project-specific instructions for all agents working in this repository. Keep these concise, actionable, and consistent with `PRODUCT/` and `ARCHITECTURE/`.

## Invariants and conventions

- [Project rules, compatibility constraints, security/privacy requirements]

## Structure and architecture

- `PRODUCT/` and `ARCHITECTURE/` are authoritative, durable documentation of existing and planned behavior/architecture. Keep them terse and direct: no draft disclaimers, MVP framing, or planning questionnaires. Label future behavior without implying it is already implemented. Do not link from them into `TASKS/`; task artifacts are temporary. Tasks may link to product and architecture docs.

## Task system and harness

- Task system: Markdown task-directory adapter. Official task cards live in `TASKS/KANBAN/`; planning/progress artifacts in `TASKS/WIP/<task>/` (`brainstorm.md` + `todos.md`, both required before dispatch); completed artifacts in `TASKS/COMPLETE/`. Root `BACKLOG.md` is quick capture only. See the skill's [Markdown adapter](.agents/skills/software-factory/references/task-management/directory-of-markdown-docs.md).
- Worker mechanism: this repo runs under Pi with pi-subagents for delegation. The orchestrator provisions `<repo>/.worktrees/<task-name>` on branch `<task-name>` from clean, committed `main` and starts the worker there; workers never create worktrees. Validate pi-subagents launching into a pre-created worktree with dummy jobs before dispatching real work. See the skill's [Pi adapter](.agents/skills/software-factory/references/agent-harness/pi.md).

## Build and QA — undecided

No run/test/QA commands or product QA affordances defined yet. When they are, record them under Commands and QA below, and mark tasks blocked where independent product QA is impossible rather than treating tests as proof.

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