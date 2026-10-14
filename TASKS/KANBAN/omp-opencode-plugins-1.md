---
type: task
status: todo
board_order: 340
created: 2026-10-14
touched: 2026-10-14
tags: []
---

# OMP and OpenCode Rook plugins

Implement native Rook integrations for Oh My Pi (OMP) and OpenCode with the exact current Pi capability set: canonical Rook skill, resolved loopback service URL, persistent/reinjected compaction retention and known-ID recovery guidance. Treat the hosts as distinct APIs; do not assume OMP compatibility with Pi or OpenCode v1 compatibility with installed v2.

Operator waived brainstorming and authorized autonomous planning, implementation, real-agent fixture QA, local merge and cleanup. Third serial task; starts after Codex and Claude Code land and are cleaned up. The two host adapters are separate implementation slices within this requested task and execute sequentially, one writer at a time.

Planning: [brainstorm](../WIP/omp-opencode-plugins-1/brainstorm.md) · [todos](../WIP/omp-opencode-plugins-1/todos.md).

## Acceptance

- Both hosts natively discover/load the skill and receive canonical guidance/location through their actual supported lifecycle APIs.
- Configuration and privacy/presence/authorization semantics match Pi; no new custom tools, heartbeat, startup probe or unsolicited state delivery.
- Tests use current host API/loader contracts, not fabricated shims or OpenCode v1 hooks.
- Fresh real OMP and OpenCode agents each discover and use the observed fixture via Rook; separate evidence for each, no answers planted in prompts.
- Documentation, regression checks, local merge, archive and owned-resource/worktree/branch cleanup complete.
