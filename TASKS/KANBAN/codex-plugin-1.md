---
type: task
status: todo
board_order: 320
created: 2026-10-14
touched: 2026-10-14
tags: []
---

# Codex / ChatGPT Rook plugin

Implement Pi-equivalent Rook capability discovery, service-location and persistent lifecycle guidance for Codex CLI and supported local Codex in the ChatGPT desktop app. Investigate where ChatGPT versus Codex plugin support differs; implement desktop support when supported, explicitly document unsupported cloud/local-access boundaries rather than exposing the loopback service publicly.

Operator waived interactive brainstorming and authorized autonomous implementation, live fixture QA, local merge and cleanup. First in the serial queue; no remote publication.

Planning: [brainstorm](../WIP/codex-plugin-1/brainstorm.md) · [todos](../WIP/codex-plugin-1/todos.md).

## Acceptance

- Shared skill/instruction source, matching service configuration/validation and no startup network probe, heartbeat, read reactivation, or unsolicited environment events.
- Host-native skill discovery and persistent/reinjected guidance through session start/resume/compaction; configuration/path failures surface safely.
- Real fresh Codex agent checks active environments and uses observed fixture llms.txt or WebMCP via Rook, with commands/transcript evidence and no answers planted in its prompt.
- Installation/use/desktop support matrix, regression tests, privacy-safe diagnostics, and reproducible QA documented.
- Completed work merged locally, artifacts archived, owned QA resources stopped and task worktree/branch removed before task two begins.
