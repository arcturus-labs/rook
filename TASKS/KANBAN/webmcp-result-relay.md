---
type: task
status: in-progress
board_order: 4400
created: 2026-11-04
touched: 2026-11-04
status_history:
  - "2026-11-04 | created -> in-progress"
---

# Relay WebMCP results through the Chrome extension worker

Route tool results from the injected isolated-world script through the trusted extension background worker, rather than fetching localhost from the website context. Preserve ownership, document-token and call correlation protections. Keep SSE and native tool execution in the owner document. No database changes or broad CORS relaxation.

User explicitly waived brainstorming and authorized immediate implementation.

## Acceptance

- Successful and failed tool executions return through extension messaging and background HTTP.
- Validate sender/document ownership, environment, current token and port; reject stale or forged messages without forwarding.
- Preserve deadlines, no replay, generic diagnostics and privacy guarantees.
- Regression tests and independent running-product verification demonstrate cross-origin result delivery; report blocked if browser prerequisites prevent verification.
- Update affected architecture and setup guidance where applicable.

## Execution

Planning: `TASKS/PLANNING/webmcp-result-relay/` (move to dated WIP at dispatch).
Worker: pending launch; branch/worktree `webmcp-result-relay` / `.worktrees/webmcp-result-relay`.
