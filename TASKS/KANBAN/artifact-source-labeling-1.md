---
type: task
status: todo
board_order: 4460
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: []
status_history:
  - "2026-11-11 | created -> todo"
---

# Artifact source labeling — 1

Future work; deliberately deferred out of [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md). Not planned, not dispatch-ready.

## Desired outcome

Rook records and shows where each artifact came from, so the user and agents can tell artifacts discovered on a site apart from ones injected from an artifact store or authored personally.

## Notes carried from the Injectable WebMCP planning

- Today every artifact is effectively "discovered" (`personal` is always false). The earlier idea: replace `personal` with a `source` that is `discovered`, `personal`, or the name of an artifact store; no separate "where discovered" field (the environment, plus an optional origin URL, is enough).
- An injected package's tools reach Rook through the ordinary discovery relay, so what Rook stores for the page looks identical to tools the site itself published. Labeling needs the injector to tell Rook which package and store the tools came from.
- Rook keeps one stored record of a page's WebMCP tools per environment (the "bundle"). Every time the page's tools change, the extension sends the complete current list (a "snapshot") and Rook replaces the record. A label kept on that record would be wiped by the next snapshot unless it is re-sent or kept separately; this is an implementation detail for whoever builds this.
- Several injectable packages can apply to one environment and may be added or removed independently, but their tools share that one record. Decide per-bundle versus per-tool labeling.
- Decide who reads the label: Rook client UI, the HTTP API responses, and/or the generated skill text agents read.
- Trust, approval and executability of sources are separate and not part of this card.

## Related work

- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)
- [Artifact service — 1](artifact-service-1.md)
