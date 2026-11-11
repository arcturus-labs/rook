---
type: task
status: todo
board_order: 4470
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: []
status_history:
  - "2026-11-11 | created -> todo"
---

# Log visibility in the UI — 1

Future work; not planned, not dispatch-ready.

## Desired outcome

Rook's logs, including failures from the Chrome observer and extension, can be seen in the Rook client rather than only by hunting through files and consoles.

## Notes

- Today the service logs to rotating `ROOK_HOME/logs/service.log`, and the Chrome observer logs JSON lines (`{component:'rook.chrome', operation, outcome}`) to the extension service worker's DevTools console (`chrome://extensions` → Rook → service worker). A failed injection of an injectable WebMCP package ([Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)) is a good example: it is logged only there.
- Decide how extension logs reach Rook (report to the service versus read separately), retention, and redaction. The existing rule stands: never log capability/reminder contents, script contents, arguments, credentials or other private data.
- Decide what the client shows (recent failures per environment, a general log view, filtering).

## Related work

- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)
- [Rook client — 1](../COMPLETE/2026-10-01-rook-client-1/rook-client-1.md)
