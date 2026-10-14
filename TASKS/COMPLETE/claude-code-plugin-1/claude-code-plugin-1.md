---
type: task
status: done
board_order: 330
created: 2026-10-14
touched: 2026-10-14
tags: []
---

# Claude Code Rook plugin

Implement the current Pi Rook capability set as a native Claude Code plugin: shared skill, correctly resolved service location, persistent/reinjected compaction and known-ID recovery guidance. No custom tool, heartbeat, activation-on-read, unsolicited state delivery or automatic authorization.

Operator waived brainstorming and authorized autonomous planning, implementation, real-agent fixture QA, local merge and cleanup. Second serial task; starts only after Codex task lands and is cleaned up. No remote publication.

Planning: [brainstorm](brainstorm.md) · [todos](todos.md).

Result: [outcome](outcome.md) · [live QA evidence](qa-evidence.md).

Merged as `01e9d2c`; parent inspected adapter and evidence, reran Claude/Codex tests (6/6) on main and Pi loader (1/1) on task checkout. Clean merged worktree/branch removed; no worktree-local processes remained.

## Dispatch

- Async workflow `7e69d9e7-f8a3-4115-a1e6-de9d502b2e06`, child key `claude-implementation`, native worker, fresh context, `openai-codex/gpt-6.1-sol:low`.
- Worktree `.worktrees/claude-code-plugin-1`, branch `claude-code-plugin-1`, base `b62d4fd8d6b9bc64376b0062fb1ae9159b6120b4`.
- Codex predecessor merged/archived/cleaned. Parent owns final merge/archive/cleanup, then OMP/OpenCode dispatch.

## Acceptance

- Native plugin skills/hooks load in installed Claude Code, including unrelated cwd and paths with spaces; canonical shared sources/configuration reused without drift.
- Lifecycle guidance survives supported compact/resume paths; safe configuration/load errors and no startup networking.
- Fresh real Claude Code agent discovers and uses observed fixture llms.txt or WebMCP through Rook; evidence proves behavior, not just loading.
- Tests, installation/trust/config/diagnostic docs and reproducible live QA present.
- Merge, archive, owned-resource stop and worktree/branch cleanup complete before OMP/OpenCode begins.
