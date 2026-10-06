---
type: task
status: todo
board_order: 13000
created: 2026-10-06
touched: 2026-10-06
source_issue: ""
tags: []
status_history:
  - "2026-10-06 | created -> todo"
---

# Route hosting — future

Standalone future exploration; no prerequisites. A single local server mounts independent apps under their own route prefixes (e.g. `/rook/*`, `/kanban/*`). Any number of sub-applications; Rook and the Kanban board are the first two examples, not the limit.

## Possibilities

- **Shared process, mounted routers:** each app owns a prefix and registers its routes/static assets with one server. Single port, shared lifecycle and logging. Every app must fit the host runtime (or be proxied); one crash affects all mounts.
- **Separate processes, separate ports:** each app runs independently on its own localhost port. Full isolation and stack freedom; N ports to manage, cross-origin calls from browsers.
- **Separate processes + tiny reverse proxy:** apps keep independent lifecycles on localhost ports; a small proxy maps prefixes to ports. Middle ground with more moving parts.

## Notes

- The `/rook` API prefix already keeps this door open; no action required now.
- When the second app arrives, choose topology based on actual pain, not upfront speculation.
- Open: route-pack discovery/installation, static SPA serving per prefix, shared vs per-app logging, failure isolation expectations.
