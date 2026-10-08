---
type: task
status: todo
board_order: 10000
created: 2026-10-05
touched: 2026-10-05
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# External observers — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [external-observers-1](external-observers-1.md).
Architecture: [External observers](../../ARCHITECTURE/external-observers.md).

## Future candidates

- Observers beyond the first selected example: Chrome, Mac, application-specific observers, and participating environments.
- Richer app context and capability discovery formats.
- Publish state changes alongside activations/deactivations.
- Observation/data-sharing access controls and review boundaries.
- Additional artifact probes beyond `llms.txt`: well-known agent files, A2A agent cards, `AGENTS.md`. Each is a new probe entry on the existing hierarchy traversal.
- Observer-supplied reminders; iteration 1 deliberately sends none.
- Encrypted or otherwise protected storage for artifacts fetched with user credentials, if the database ever leaves the local machine.
- Scheme-less web identity (`web:stripe.com/x` rather than `web:https://stripe.com/x`): coordinate extension identity and tests, service seed fixtures, client test links, and existing SQLite environment/artifact rows plus capability paths. `environmentId()` already accepts it, but changing IDs in-place risks duplicates/orphans, and HTTP vs HTTPS collisions need a product decision before migration.
- Packaged (non-unpacked) distribution of the Chrome extension.
