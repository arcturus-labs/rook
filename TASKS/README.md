# Tasks

## Component iterations

- `<component>-1.md`: first working increment, not the whole component.
- `BACKLOG/<component>.md`: rolling collection of deferred ideas and requirements for that component; not dispatch-ready, not the official board. See root `BACKLOG/`.
- While planning an increment, separate **this iteration** from **future work**. Move deferred items into the component's backlog file and link the two.
- After the first-iteration tickets are complete, review the component's backlog file. Extract a bounded slice into `<component>-2.md`; leave the remaining work in the backlog.
- Repeat for `-3`, `-4`, etc. Completed numbered cards move to `TASKS/COMPLETE/` (see Layout and planning below); do not discard remaining backlog ideas.
- Backlog items are candidates, not implementation commitments. Agree scope, schemas, acceptance criteria, and product QA during each iteration's planning.

Components: environment service, artifact service, external observers, agent plugins, and Rook client. Cross-cutting tasks such as defining a demo remain separate.

## Layout and planning

- `KANBAN/`: official task cards with board frontmatter.
- `PLANNING/<task>/`: undated planning home containing `brainstorm.md` and `todos.md`; link it from the official card immediately. Copy both skill templates when planning starts; leave `todos.md` unchanged until the user explicitly says brainstorming is complete.
- `WIP/YYYY-MM-DD-<task>/`: move the planning directory here at dispatch, using the dispatch date. Update document paths and card links and commit the move before default worktree provisioning. Both populated documents are required before dispatch under the default workflow. Official cards, branches and worktrees remain undated.
- `COMPLETE/YYYY-MM-DD-<task>/`: move WIP artifacts here on completion, keeping the original dispatch-date prefix. Include `outcome.md`, verification evidence and hands-on usage instructions; archive the official card here from `KANBAN/` and update relative links and task status. `KANBAN/` holds only live cards.
- `ABANDONED/YYYY-MM-DD-<task>/`: archive abandoned task cards and their planning/WIP artifacts together using the abandonment date. Mark status `abandoned`, record the user's rationale at the top of the task and brainstorm, close planning, and update links. Remove the card from `KANBAN/`; preserve research and partial-work disposition without claiming implementation or validation completed.
- The [Software Factory task contract](../.agents/skills/software-factory/references/task-management/README.md) owns the lifecycle; honor explicit [user-directed workflow](../.agents/skills/software-factory/SKILL.md#user-directed-workflow) exceptions. Do not bulk-migrate historical records or infer completion from a directory name. Existing OMP/OpenCode evidence is in `COMPLETE/2026-10-14-omp-opencode-plugins-1/` while its [live card](KANBAN/omp-opencode-plugins.md) remains blocked pending OpenCode live acceptance; preserve this recorded exception.
- Root `BACKLOG/`: quick capture, not the official board. `GENERAL.md` for cross-cutting ideas; one file per component (`environment-service.md`, `artifact-service.md`, `external-observers.md`, `agent-plugins.md`, `rook-client.md`, plus standalone explorations like `route-hosting.md`) for deferred, component-specific ideas.

## Pending agent-integration decisions

These are planning decisions, not authorization to add product features. Record the user's eventual choices (including explicit none) in the relevant task's brainstorm and acceptance criteria:

- **Rook client WebMCP exposure:** should the read-only browser client expose any agent-invokable actions or workflows? Existing WebMCP discovery/invocation transport is separate from exposing client tools; see [client architecture](../ARCHITECTURE/rook-client.md) and the skill's [web frontend guidance](../.agents/skills/software-factory/references/how-we-build/web-frontend.md). If adopted, agree contracts, browser/runtime discovery support, permissions, sensitive-action confirmation and real integration verification.
- **Mac observer AppleScript/SDEF exposure:** should the observer itself expose objects, properties, commands or workflows, or explicitly none? Consuming other apps' dictionaries does not settle its own scripting surface; see [observer architecture](../ARCHITECTURE/external-observers.md#mac-observer) and [Mac application guidance](../.agents/skills/software-factory/references/how-we-build/mac-applications.md). If adopted, agree stable identifiers, results/errors, permissions, confirmations and real-interface verification.

Product and architecture docs describe the overall system. Tasks own iteration scope and deferred work; tasks may link to those docs, not the reverse.
