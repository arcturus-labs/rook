---
type: task
status: todo
board_order: 4454
created: 2026-12-14
touched: 2026-12-14
tags: [webmcp, chrome-observer]
status_history:
  - "2026-12-14 | created -> todo"
---

# Investigate WebMCP tool readiness and discovery timeouts

Chrome 160 adds `waitForToolsUntil()` for asynchronous registration, with a current 10-second readiness timeout. Rook uses 3-second discovery and bridge timeouts. Verify actual native and polyfill behavior before calling this a defect; if affected, ensure tools are discovered after readiness without hanging indefinitely or losing changes. Include real-browser asynchronous registration and timeout/recovery journeys in product QA.

Source: https://developer.chrome.com/docs/ai/webmcp/updates
