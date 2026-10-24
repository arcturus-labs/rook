# Task execution: phantom WebMCP capabilities

Official task: TASKS/KANBAN/webmcp-phantom-capabilities.md Planning directory: TASKS/COMPLETE/2026-10-14-webmcp-phantom-capabilities/ Worktree: .worktrees/webmcp-phantom-capabilities (provisioned by orchestrator) / branch `webmcp-phantom-capabilities` Worker: native worker, `claude-bridge/claude-sonnet-5-5:low`

Simple checklist (operator-requested; no normal brainstorming). Check items off with a short note after ` ~ `.

## Checklist

- [x] Verify assigned worktree/branch/clean state; read AGENTS.md, the task card and brainstorm.md.
- [x] Look into this problem.
- [x] Look at this image: [observer-screenshot.png](./observer-screenshot.png).
- [x] Look at these environments (read-only against the production service's GET APIs, plus an isolated reproduction).
- [x] Figure out the problem.
- [x] Document it in `TASKS/COMPLETE/2026-10-14-webmcp-phantom-capabilities/findings.md` (root cause, evidence, why the other environments are correct).
- [x] Formulate a fix and add the plan to `findings.md`.
- [x] Write failing regression tests first, then fix it (test-driven development).
- [x] Run observer, service and client tests, typecheck and builds that apply; rebuild any generated observer output the repo tracks.
- [ ] Sync current main, rerun affected checks, write `outcome.md` (cause, fix, evidence, how to verify in the real panel, any cleanup of already-saved phantom capabilities), and commit.
- [ ] Parent reviews, merges locally, archives the card and WIP flat into `TASKS/COMPLETE/2026-10-14-webmcp-phantom-capabilities/`, and removes the worktree/branch.

## Blockers

Record only genuine blockers (for example needing a product decision) and contact the supervisor.
