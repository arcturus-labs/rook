---
type: task
status: todo
board_order: 4455
created: 2026-12-14
touched: 2026-12-14
tags: [webmcp, security, agent-plugins]
status_history:
  - "2026-12-14 | created -> todo"
---

# Define WebMCP annotation handling

Review how Rook presents and handles `consequentialHint`, `untrustedContentHint`, `debugging`, and `readOnlyHint`. Agree whether and how agents should receive actionable warnings, confirmation guidance, and developer-tool filtering. Site-supplied hints are untrusted and their absence never grants authorization. Verify the resulting behavior through the actual agent-facing capability and an isolated live browser journey.

Source: https://developer.chrome.com/docs/ai/webmcp/updates
