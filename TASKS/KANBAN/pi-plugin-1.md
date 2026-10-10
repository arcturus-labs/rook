---
type: task
status: in_progress
board_order: 7000
created: 2026-10-05
touched: 2026-10-10
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
  - "2026-10-10 | todo -> in_progress"
---

# Pi plugin — 1

Architecture: [Agent plugins](../../ARCHITECTURE/agent-plugins.md).
Future work: [agent-plugins backlog](../../BACKLOG/agent-plugins.md).
Planning: [brainstorm](../WIP/pi-plugin-1/brainstorm.md) and [execution checklist](../WIP/pi-plugin-1/todos.md).

## Approved scope

Thin Pi extension at `plugins/pi/` contributes a harness-neutral `plugins/skills/rook/` skill and the configured Rook service URL in the system prompt. Skill teaches API-driven active-environment discovery, capability and reminder reads, trust boundaries, and basic diagnostics. No dedicated tool or activation endpoints in the skill.

Set only capability/reminder roots to `0300`: known-path reads work, directory listings fail for agents and the user alike. This is an accident barrier, not a sandbox. Add a separate `dev/fixture-site/` with browsable page and distinctive llms.txt for QA; leave Chrome test fixtures unchanged.

No installer, packaging, settings edits, other hosts, event-delivery hooks, directory rename, or scripted end-to-end agent QA framework.

## Acceptance and validation

- Dev-load extension with `pi -e /absolute/path/to/plugins/pi`; shared skill is discovered.
- URL matches service configuration precedence, including nonstandard ports and unrelated agent cwd; supported prompt contribution survives rebuilding without replacing other instructions.
- Both roots reject listing, API-returned paths remain readable, and lifecycle/materialization/cleanup tests pass for existing and new roots.
- Shared skill follows approved outline, covers reminders and authorization boundaries, and uses API rather than directory enumeration.
- Service tests/typecheck/build, focused fixture/extension/config tests, and Chrome regression tests pass.
- Agreed manual Chrome observer → Rook → fresh Pi walkthrough answers Fixture API version `v9.3.1-quokka` with tool-call evidence. Missing interactive access is explicitly pending, not a pass.
- Host diagnostics and Rook request IDs make failures diagnosable; do not log private content or secrets.

## Planning and dispatch

- [x] Scope and `0300` consequences explicitly approved by user on 2026-10-10.
- [x] Brainstorm finalized and execution checklist populated.
- [x] Deferred hosts, hooks, and installers retained in component backlog.
- [x] Async smoke test completed successfully (`70e526fd-9cbe-43f6-b0a6-502ddb2b7b9b`).
- [x] Commit planning, provision isolated worktree, and dispatch async worker.

### Dispatch receipt

- Worker: async `worker`, run `d4e6e680-1bae-4d6e-98ea-80cb5dac66b5`.
- Worktree: `.worktrees/pi-plugin-1`; branch: `pi-plugin-1`.
- Base: `0336d2295bff83a220ba1230c056e8fecc9afb22`; main and worktree verified clean before launch.
- Progress: worker run failed on Codex usage limit after committing implementation (`59a6165`) plus a read-audit commit (`17223cc`). Component tests/evidence recorded in worktree todos; manual Chrome → fresh-Pi walkthrough explicitly pending. Worktree clean, main untouched.
- Read audit (worker's final commit): it read software-factory SKILL.md, worker/how-we-build/QA/Pi-harness/task-management refs, the personal-skills SKILL, both original WIP docs, and the generated evidence files; reported no missed requirements. It never answered the live steer — quota killed it first.
- Relaunch `86340766-471b-43df-8735-a52727207767` (`meta/muse-spark-1.3-contributor:high`) completed: no code changes needed, re-validation evidence committed as `1726f6b`. Service 15/15, extension/fixture tests pass, Chrome 13/13, CLI discovery exit 0, diff-check clean, worktree clean. Manual Chrome → fresh-Pi walkthrough explicitly pending. No merge/integration until parent inspects and manual QA completes.
- Mission: `a89a8ddb-ffa4-4ce3-9d6e-ae324addd684`.

Related: [Environment service — 1](../COMPLETE/environment-service-1/environment-service-1.md).
