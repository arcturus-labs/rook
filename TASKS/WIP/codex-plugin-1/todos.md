# Task execution: Codex / ChatGPT Rook plugin

Official task: TASKS/KANBAN/codex-plugin-1.md
Planning directory: TASKS/WIP/codex-plugin-1/
Worktree/branch: .worktrees/codex-plugin-1 / codex-plugin-1 (parent provisions before launch)
Worker/base commit: recorded on official card at dispatch.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/ and ARCHITECTURE/. ~ Parent inspected plugin architecture and current Pi/config/fixture contracts; worker rereads relevant docs.
- [x] Create brainstorm.md and todos.md and generate plan (orchestrator). ~ User waived interactive brainstorming.
- [ ] Review all task WIP documents (worker).
- [ ] Before launch verify clean committed main, provision matching worktree, verify plan, launch (orchestrator).
- [ ] Verify assigned pwd/branch/clean status before edits; never create a checkout or work from main (worker).
- [ ] Confirm scope manageable; escalate missing product decisions rather than broadening.
- [ ] Verify installed Codex plugin/skill/hook contracts and local desktop boundaries against official docs; record host version and capability matrix.
- [ ] Add failing tests for manifest discovery, canonical skill/instruction loading, resolved nondefault URL, config errors, unrelated cwd/spaced paths, hook lifecycle and no startup networking.
- [ ] Implement native plugin package and bounded hook adapters using shared sources/configuration; generate self-contained host package only where containment requires it, with deterministic drift checks.
- [ ] Test actual host loading and startup/resume/compaction contributions; preserve other context, no duplicate contribution, no custom tools/heartbeat/push/read reactivation.
- [ ] Document safe temporary loading/install/trust/uninstall, dependencies, config refresh, diagnostics, and exact ChatGPT/Codex desktop support limitations without claiming untested functionality.
- [ ] Build/start isolated Rook service + development fixture, observe llms.txt or native WebMCP through isolated Chrome without touching the normal profile. Prepare reproducible script/handoff under plugin/task scope.
- [ ] Run fresh real Codex with actual plugin enabled; request environment discovery and use of fixture without giving answers or files in the prompt. Assert API version/endpoint learned through Rook or WebMCP query/UI change. Retain concise safe transcript/evidence and exact commands.
- [ ] Exercise unavailable service and inactive-known-ID recovery, skill/reminder permission boundaries and malformed configuration as appropriate; do not claim model-driven coverage from unit tests.
- [ ] Stop owned QA processes and remove owned temporary homes; restore permissions only for disposable-home cleanup, never in agent workflow.
- [ ] Run plugin tests plus affected shared/service/Pi checks, typechecks/builds; update ARCHITECTURE/agent-plugins.md with implemented contract and limitations.
- [ ] Self-review actual diff, fix issues, sync current main and rerun affected checks after conflicts.
- [ ] Write outcome.md and QA evidence with results, decisions, exact repro commands and residual gaps; commit complete worker work.
- [ ] Parent independently inspects/tests, merges locally, marks done and archives card/WIP flat into COMPLETE/codex-plugin-1; no human QA gate per explicit authorization.
- [ ] Parent verifies branch ancestry/clean worktree and owned-process shutdown, removes task worktree/branch and commits bookkeeping; only then launches Claude task.

## Blockers

Record concrete attempts and next action only if truly blocked. Missing desktop local support is a documented platform limitation, not permission to publish local data or invent a cloud bridge. Failed live CLI QA must remain visible and cannot be relabeled a pass.
