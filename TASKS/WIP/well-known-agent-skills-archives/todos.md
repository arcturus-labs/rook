# Task execution: <task title>

Official task: <path or URL>
Planning directory: `TASKS/WIP/<task>/`
Worker/session: <assigned identity>
Worktree: `<repo>/.worktrees/<task-name>` (provisioned by orchestrator)
Branch: `<task-name>`
Base commit: <committed main SHA>

Orchestrator: copy this template unchanged to `TASKS/WIP/<task>/todos.md` when planning begins. Only after the user explicitly indicates brainstorming is complete, replace placeholders and fill in a descriptive, ordered checkbox plan, including nested steps where useful. Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `, for example: `- [x] Add activation endpoint. ~ Validation tests pass.` Add a separate details section only when needed and reference it from the checklist item. The orchestrator and user should already have clearly outlined the requirements. Work within that agreed scope; escalate requirement questions only when a requirement has obviously been omitted.

## Checklist

- [ ] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/.
- [ ] Create TASKS/WIP/<task>/brainstorm.md and TASKS/WIP/<task>/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator).
- [ ] Review all TASKS/WIP/<task> documents (worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.
- [ ] <Implement each vertical slice using test-driven development, with acceptance criteria and nested checkboxes as needed.>
- [ ] <Relevant tests and checks.>
- [ ] <Independent product QA steps and expected observable results.>
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready.
- [ ] Clean up worktree.

## Blockers (only when truly blocked)

- <Reason, attempts, and decision/prerequisite needed; also update shared task state.>
