---
type: task
status: todo
board_order: 4453
created: 2026-11-24
touched: 2026-11-24
source_issue: ""
tags: [bug, agent-plugins, skills]
status_history:
  - "2026-11-24 | created -> todo"
---

# Update canonical Rook skill for implemented capabilities

Not planned or dispatch-ready. Separate from the WebMCP implementation bugs: this is agent-facing guidance across all supported capability types.

## Problem

`plugins/skills/rook/SKILL.md` describes current capabilities as ordinary skills and llms.txt and documents only those API shapes. The service also exposes live WebMCP, native `agents_md`, and generated `applescript` capabilities. Agents consuming the canonical skill receive incomplete discovery and usage guidance.

## Desired outcome

Keep the canonical skill concise and consistent with current API/source behavior:

- Explain how agents recognize and read all implemented capability types, including generated skill paths and native guidance/dictionary references.
- Distinguish persisted static artifacts from ephemeral WebMCP catalogs/files. Saved detail or an old path does not establish live tool availability.
- Explain exact registration handles, stale-definition refresh, and no automatic replay for WebMCP calls, preferably by directing agents to the generated skill rather than duplicating its full invocation contract.
- Preserve known-ID recovery, activity-window semantics, filesystem enumeration boundaries, untrusted-content handling, and user authorization rules.
- Ensure all host integrations consume the same canonical source; identify any generated packages that need rebuilding/reinstallation.

Relevant code: `plugins/skills/rook/SKILL.md`, `plugins/rook-instructions.md`, `plugins/{pi,codex,claude-code,omp,opencode}/`, `service/services/environment/index.ts`, and `service/services/artifact/handlers/`.

## Acceptance and product verification

- Check documented list/detail shapes and paths against the current service, not just PRODUCT/ARCHITECTURE prose.
- Run applicable plugin/source-copy regression checks.
- Independently verify a real agent can discover and read representative ordinary, native, and live capabilities using the revised skill, including honest handling of a disconnected WebMCP capability.
- Use isolated fixtures/home/port; record observable evidence in the implementation plan/outcome. No new tools, unsolicited notices, or permission expansion.
