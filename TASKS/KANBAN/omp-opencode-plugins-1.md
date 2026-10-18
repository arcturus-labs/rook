---
type: task
status: blocked
board_order: 340
created: 2026-10-14
touched: 2026-10-18
tags: []
---

# OMP and OpenCode Rook plugins

Implement native Rook integrations for Oh My Pi (OMP) and OpenCode with the exact current Pi capability set: canonical Rook skill, resolved loopback service URL, persistent/reinjected compaction retention and known-ID recovery guidance. Treat the hosts as distinct APIs; do not assume OMP compatibility with Pi or OpenCode v1 compatibility with installed v2.

Operator waived brainstorming and authorized autonomous planning, implementation, real-agent fixture QA, local merge and cleanup. Third serial task; starts after Codex and Claude Code land and are cleaned up. The two host adapters are separate implementation slices within this requested task and execute sequentially, one writer at a time.

Recorded planning/evidence: [brainstorm](../COMPLETE/2026-10-14-omp-opencode-plugins-1/brainstorm.md) · [todos](../COMPLETE/2026-10-14-omp-opencode-plugins-1/todos.md). The existing artifact location does not imply live acceptance or change this card's blocked status.

## Dispatch

- Async serial workflow `aed0fbd1-e014-45cf-a608-75f81896731a`; OMP worker key `omp-implementation`, then OpenCode worker key `opencode-implementation` only after committed clean OMP live-QA handoff. Fresh contexts, `openai-codex/gpt-6.1-sol:low`, one writer at a time.
- Worktree `.worktrees/omp-opencode-plugins-1`, branch `omp-opencode-plugins-1`, initial base `4a05e2d292e49fe140fb7dd3bfb233076b325e9e`.
- Codex and Claude predecessors merged/archived/cleaned. Parent owns final validation, merge, archive and worktree/branch cleanup.

## Current state

OMP implementation and actual fixture/resume/compaction/outage proof passed (`d9a2843`). OpenCode v2 implementation/native-loader/type/component checks are committed (`a6a4c65`), but **live acceptance is blocked**: existing Anthropic/OpenAI/Google host credentials failed three bounded attempts before model execution. No credential repair or further sweep authorized; safe details in [OpenCode QA](../COMPLETE/2026-10-14-omp-opencode-plugins-1/opencode-qa-evidence.md).

Parent review's test-isolation fix was committed as `7182a3b`. Both adapters merged locally as `d6c9e93`; parent reran all five-host plugin checks (12 tests) and OpenCode typecheck on main successfully. Worker branch/worktree removed after clean-state/ancestry/process verification; no worker or owned QA resources remain. Implementation integration is complete, **not live acceptance**. Remaining QA requires working authentication in actual OpenCode; OMP proof does not discharge it.

Next action: operator repairs OpenCode authentication through its normal login workflow, then provision a fresh worktree from clean main for outstanding observed-fixture/live recovery/compaction QA. No further provider sweep or credential inspection is authorized. Planning/evidence are actually stored in `TASKS/COMPLETE/2026-10-14-omp-opencode-plugins-1/`; this maintenance pass repairs links without moving historical artifacts or declaring acceptance. This card remains blocked until the outstanding live QA is demonstrated; no completion is inferred from the directory name.

## Acceptance

- Both hosts natively discover/load the skill and receive canonical guidance/location through their actual supported lifecycle APIs.
- Configuration and privacy/presence/authorization semantics match Pi; no new custom tools, heartbeat, startup probe or unsolicited state delivery.
- Tests use current host API/loader contracts, not fabricated shims or OpenCode v1 hooks.
- Fresh real OMP and OpenCode agents each discover and use the observed fixture via Rook; separate evidence for each, no answers planted in prompts.
- Documentation, regression checks, local merge, archive and owned-resource/worktree/branch cleanup complete.
