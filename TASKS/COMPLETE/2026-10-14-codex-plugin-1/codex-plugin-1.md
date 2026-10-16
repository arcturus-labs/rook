---
type: task
status: done
board_order: 320
created: 2026-10-14
touched: 2026-10-14
tags: []
---

# Codex / ChatGPT Rook plugin

Implement Pi-equivalent Rook capability discovery, service-location and persistent lifecycle guidance for Codex CLI and supported local Codex in the ChatGPT desktop app. Investigate where ChatGPT versus Codex plugin support differs; implement desktop support when supported, explicitly document unsupported cloud/local-access boundaries rather than exposing the loopback service publicly.

Operator waived interactive brainstorming and authorized autonomous implementation, live fixture QA, local merge and cleanup. First in the serial queue; no remote publication.

Planning: [brainstorm](brainstorm.md) · [todos](todos.md).

Result: [outcome](outcome.md) · [live QA evidence](qa-evidence.md).

Merged as `191c47f`; parent reran Codex tests (3/3) on main and Pi loader (1/1) on task checkout. Completed worktree and branch removed; no worktree-local processes remained.

## Dispatch

- Workflow: `6f6cdd4c-5db6-428a-ab8e-079f66612b91`, child key `codex-implementation`, native async worker, fresh context, `openai-codex/gpt-6.1-sol:low`.
- Worktree: `.worktrees/codex-plugin-1`; branch: `codex-plugin-1`; base: `2d5ec004f595fb7dbc7c3446aff6625688cdf53e`.
- Parent owns integration/archive/cleanup and serial continuation to Claude Code, then OMP/OpenCode. Serial continuation: Claude Code next, then OMP/OpenCode. Parent owns the remaining rollout.

## Acceptance

- Shared skill/instruction source, matching service configuration/validation and no startup network probe, heartbeat, read reactivation, or unsolicited environment events.
- Host-native skill discovery and persistent/reinjected guidance through session start/resume/compaction; configuration/path failures surface safely.
- Real fresh Codex agent checks active environments and uses observed fixture llms.txt or WebMCP via Rook, with commands/transcript evidence and no answers planted in its prompt.
- Installation/use/desktop support matrix, regression tests, privacy-safe diagnostics, and reproducible QA documented.
- Completed work merged locally, artifacts archived, owned QA resources stopped and task worktree/branch removed before task two begins.
