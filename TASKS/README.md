# Tasks

## Component iterations

- `<component>-1.md`: first working increment, not the whole component.
- `<component>-future.md`: rolling collection of deferred ideas and requirements; not dispatch-ready.
- While planning an increment, separate **this iteration** from **future work**. Move deferred items into the component's future card and link the two cards.
- After the first-iteration tickets are complete, review the future cards. Extract a bounded slice into `<component>-2.md`; leave the remaining work in `-future`.
- Repeat for `-3`, `-4`, etc. Keep completed numbered cards and their outcomes; do not rename the future card into an iteration or discard its remaining ideas.
- Future-card items are candidates, not implementation commitments. Agree scope, schemas, acceptance criteria, and product QA during each iteration's planning.

Components: environment service, repository service, external observers, agent plugins, and Rook client. Cross-cutting tasks such as defining a demo remain separate.

## Layout and planning

- `KANBAN/`: official task cards with board frontmatter.
- `WIP/<component>-<number>/`: iteration-specific `brainstorm.md` and `todos.md`.
- Copy both templates when planning starts. Leave `todos.md` unchanged until the user explicitly says brainstorming is complete.
- `COMPLETE/`: completed planning/outcome artifacts; link them from the original numbered card.
- Root `BACKLOG.md`: quick capture, not the official board.

Product and architecture docs describe the overall system. Tasks own iteration scope and deferred work; tasks may link to those docs, not the reverse.
