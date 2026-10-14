# Task execution: Discover WebMCP tools before injecting the connection script

Official task: [webmcp-discovery-before-injection.md](../../KANBAN/webmcp-discovery-before-injection.md)
Planning directory: `TASKS/WIP/webmcp-discovery-before-injection/`
Worker/session: assigned at dispatch through Codex collaboration
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/webmcp-discovery-before-injection`
Branch: `webmcp-discovery-before-injection`
Base commit: recorded at dispatch

The user approved the scope and explicitly waived further brainstorming. This is the default execution checklist. Do not delegate further.

## Checklist

- [x] Capture the bug, reproduction, proposed fix and API clue in the official task.
- [x] Create task-specific planning documents; record user authorization and deferred UI scope.
- [ ] Verify assigned branch/worktree and read AGENTS.md, task documents, PRODUCT/ and ARCHITECTURE/ before edits.
- [ ] Add a self-contained, network-free native/top-level tool discovery probe before full connection-script injection. Keep stalled discovery independent of the owner/message queue and bound/deduplicate pending work.
- [ ] Revalidate the elected live document and tool availability before connecting; unsupported/empty/polyfill/frame-only/failure cases start no transport. Preserve ordinary observation and ownership validation.
- [ ] Discover tools registered later through subsequent refresh; clear the snapshot and stop transport when the last tool disappears. Cover races and late callbacks without replaying actions.
- [ ] Add meaningful regression tests and run observer tests, typecheck and build.
- [ ] Prepare branded-Chrome QA evidence: empty-tool page without a local access grant gets no prompt/transport; PizzaMaker keeps seven tools and a successful live call. Coordinate production build/reload with the parent because the installed extension points at the main checkout. Browser test success alone is not branded-Chrome proof.
- [ ] Update architecture and setup/diagnostic documentation for the changed startup behavior. Permission explanation UI is deferred to the backlog.
- [ ] Commit task changes in the assigned worktree and report the commit, validation and any remaining QA steps to the parent for review/integration.
- [ ] Parent: verify the change, integrate without capturing unrelated working changes, complete product QA, archive task artifacts and clean up the worktree/branch.

## Boundaries

Source/test edits stay inside the assigned worktree. Shared task status/progress can be updated in the main checkout's task documents. No unrelated backlog/audit edits, skill edits, remote push, seeding production or changing browser security settings. Keep tokens/content/private URLs out of diagnostics.
