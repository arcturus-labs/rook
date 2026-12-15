---
type: task
status: todo
board_order: 4456
created: 2026-12-14
touched: 2026-12-14
tags: [webmcp, chrome-observer, compatibility]
status_history:
  - "2026-12-14 | created -> todo"
---

# Decide and verify older Chrome WebMCP compatibility

Define the supported Chrome/version range and test whether older native implementations returning stringified discovered `inputSchema` can be consumed by Rook. Current schema validation expects an object or boolean. If those browsers are supported, normalize safely and test real discovery and invocation; otherwise document the minimum supported version and verification. Do not infer browser support from spec changes alone.

Source: https://developer.chrome.com/docs/ai/webmcp/updates
