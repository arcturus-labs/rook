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
- `WIP/<component>-<number>/`: iteration-specific `brainstorm.md` and `todos.md`.
- Copy both templates when planning starts. Leave `todos.md` unchanged until the user explicitly says brainstorming is complete.
- `COMPLETE/`: on completion, the official card moves here from `KANBAN/` alongside its planning/outcome artifacts (`TASKS/COMPLETE/<task>/<task>.md`, `brainstorm.md`, `todos.md`, `outcome.md`). `KANBAN/` holds only live (non-done) cards.
- Root `BACKLOG/`: quick capture, not the official board. `GENERAL.md` for cross-cutting ideas; one file per component (`environment-service.md`, `artifact-service.md`, `external-observers.md`, `agent-plugins.md`, `rook-client.md`, plus standalone explorations like `route-hosting.md`) for deferred, component-specific ideas.

Product and architecture docs describe the overall system. Tasks own iteration scope and deferred work; tasks may link to those docs, not the reverse.
