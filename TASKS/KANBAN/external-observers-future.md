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
- Observer-scoped presence ownership in the environment service. The Chrome observer currently clears orphaned presence by deactivating every active `web:` environment it does not hold a membership for, which also clears surfaces the user deliberately retained and any `web:` presence reported by another observer. Recording which observer reported a given environment, or issuing leases, would let reconciliation target only its own entries.
- Observe visible pages, not only the focused one. Today the Chrome observer takes the active tab of the single focused window, so a page sitting on a second monitor or in a side-by-side window is never observed however long it stays there. Enumerating windows and taking the active tab of each non-minimized one approximates visibility using the permissions the observer already holds, with no content script. It does not detect occlusion: a window fully covered by another application still reports a normal state. Decide whether dwell accrues to every visible page at once or only to the focused one.
- Packaged (non-unpacked) distribution of the Chrome extension.
