# Task execution: Environment service planning

Official task: [environment-service](../../KANBAN/environment-service.md)
Planning directory: `TASKS/WIP/environment-service/`
Worker/session: user + orchestrator; no implementation worker assigned.
Worktree / branch / base commit: not provisioned; planning only.

## Checklist

- [ ] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/.
- [ ] Create `TASKS/WIP/environment-service/brainstorm.md` and `TASKS/WIP/environment-service/todos.md`, perform brainstorming and todo list generation, and update the paths here (orchestrator).
  - [x] Create planning files and capture initial user direction and historical references.
  - [ ] Complete Q&A and agree on scope and plan.
- [ ] Review all TASKS/WIP/environment-service documents (worker; applicable only if dispatched).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator; no launch authorized).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker; applicable only if dispatched).
- [ ] Confirm the task is appropriately sized; return to orchestrator if it needs decomposition.
- [ ] Agree on service responsibilities, deployment boundary, and a concrete first end-to-end behavior.
- [ ] Define API contracts, business rules, repository boundary, and actual data-store design for the MVP.
- [ ] Plan vertical slices through every layer, including error paths and persistence/restart behavior.
- [ ] Agree on tests and independent QA using the running API and real storage; record required commands/tooling in implementation planning.
- [ ] Finalize `ARCHITECTURE/environment-service.md` with the longer-term sketch, MVP boundary, and explicit open questions.
  - [x] Write starter component sketches and link them from the architecture index.
  - [ ] Resolve API/content/storage contracts and review the MVP boundary with the user.
- [ ] Create and link a separate MVP implementation task with scope, exclusions, acceptance criteria, and QA expectations. Give it its own planning home before dispatch.
- [ ] Review planning deliverables with the user and record the outcome.

## Progress and decisions

- Read both historical inversion planning documents in full.
- Captured the requirement to exercise API → business logic → repository → actual data store, not build layer-by-layer in isolation.
- Initially proposed a report/persist/query round trip. User subsequently specified activation/deactivation inputs, in-memory active state, saved capabilities, reminders, and metadata, file-based skills with durable write-back, one backend directory, and shared SQLite.
- Recorded the full follow-up and unresolved contracts in brainstorm Round 2; drafted five architecture documents and renamed the repository-service card, updating links.
- API wire schemas, file authority/synchronization, deployment, language/framework, and exact implementation slices remain undecided.

## Blockers

- Detailed implementation planning is not the current activity. Stay at high-level component responsibilities and architecture sketches; Round 2's detailed questions were premature and are deferred. Implementation readiness can be addressed later.
