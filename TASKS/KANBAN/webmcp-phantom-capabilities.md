---
type: task
status: in_progress
board_order: 350
created: 2026-10-14
touched: 2026-10-14
source_issue: ""
tags: [chrome-extension, webmcp, bug]
status_history:
  - "2026-10-14 | created -> todo (reported by user with screenshot)"
  - "2026-10-14 | todo -> in_progress (dispatched to claude-bridge/claude-sonnet-5-5:low)"
---

# Environments show WebMCP capabilities but have no tools

## The problem

In the Rook Chrome Observer side panel, several environments carry a `webmcp · 1` chip, but opening their WebMCP detail shows **no tools**. Screenshot: [observer-screenshot.png](../WIP/webmcp-phantom-capabilities/observer-screenshot.png) (copied into the task directory because the original drop location is temporary).

Environments in the screenshot:

| Environment | Chip | Expected? |
| --- | --- | --- |
| `web:docs.google.com/forms/d/1bjhc13…` | webmcp · 1 | suspicious |
| `web:googlechromelabs.github.io/webmcp-tools/demos/pizza-maker` | webmcp · 1 | correct (seven tools) |
| `web:luma.com/penny-university` | webmcp · 1 | suspicious |
| `web:www.cloudflare.com` | llms.txt · 1, webmcp · 1 | correct (real WebMCP) — **not part of the bug** |
| `web:www.linkedin.com/feed/update/urn:li:activity:7515849846021414913` | webmcp · 1 | suspicious |
| `web:calendar.google.com/…`, `web:example.com`, `web:luma.com/home`, `web:www.linkedin.com/notifications` | No capabilities | correct |

User observation: the phantom chips seem to appear on pages "a little deeper" into a site (a specific LinkedIn post and a Luma event page, versus LinkedIn notifications and Luma home which are correctly empty).

Find out **why these environments get a WebMCP capability attached** when the page exposes no tools, then fix it.

## Related work

[webmcp-discovery-before-injection](webmcp-discovery-before-injection.md) gated the page transport on native tool discovery (merged; implementation `6922779`). That fix may not cover this symptom, or this may be a stale-data/clearing gap or a separate path that creates the capability. Do not assume either way; verify.

## Planning

Operator waived the usual brainstorming; this task uses a simple investigate → document → plan → fix checklist: [todos.md](../WIP/webmcp-phantom-capabilities/todos.md), with context in [brainstorm.md](../WIP/webmcp-phantom-capabilities/brainstorm.md). Findings go in `TASKS/WIP/webmcp-phantom-capabilities/findings.md`.

## Dispatch

Worker: native `worker`, async, fresh context, `claude-bridge/claude-sonnet-5-5:low`. Run `8c6423c9-241f-4da2-a895-2c9d1e441a2c`. Worktree `.worktrees/webmcp-phantom-capabilities`, branch `webmcp-phantom-capabilities`, base `3570fa1593e31b4992b32bf5658209403f1de3bf`. Parent owns review, merge and cleanup.
