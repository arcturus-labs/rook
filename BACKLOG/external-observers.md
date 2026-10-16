# Backlog — external observers

Quick capture, not the official task system. Deferred ideas and requirements for external observers; see [external-observers-1](../TASKS/KANBAN/external-observers-1.md) and [External observers](../ARCHITECTURE/external-observers.md). When an item is promoted, delete it from this file once it is safely captured by the official task.

- Observers beyond Chrome and the planned Mac observer: other platform/application-specific observers and participating environments that report themselves. Use [External observers](../ARCHITECTURE/external-observers.md) for current lifecycle and identity rules, adapting attention signals and discovery to each platform rather than copying Chrome literally. Mac observation, richer native context, and native capability discovery have been promoted to [mac-observer](../TASKS/KANBAN/mac-observer.md); its staged delivery boundaries are being brainstormed.
- Publish state changes alongside activations/deactivations.
- Observation/data-sharing access controls and review boundaries.
- Additional artifact probes beyond `llms.txt`: well-known agent files, A2A agent cards, `AGENTS.md`. Each is a new probe entry on the existing hierarchy traversal.
- WebMCP support: the emerging standard letting websites declare agent-callable skills/tools directly on the page (e.g. via `navigator.modelContext` or similar in-page registration). The Chrome observer needs a probe/detection path for WebMCP-exposed tools on a page, distinct from static artifact fetches like `llms.txt`, since WebMCP tools are registered at runtime in the page rather than fetched from a URL.
- Observer-supplied reminders; iteration 1 deliberately sends none.
- Encrypted or otherwise protected storage for artifacts fetched with user credentials, if the database ever leaves the local machine.
- Observer-scoped presence ownership in the environment service. The Chrome observer currently clears orphaned presence by deactivating every active `web:` environment it does not hold a membership for, which also clears surfaces the user deliberately retained and any `web:` presence reported by another observer. Recording which observer reported a given environment, or issuing leases, would let reconciliation target only its own entries.
- Observe visible pages, not only the focused one. Today the Chrome observer takes the active tab of the single focused window, so a page sitting on a second monitor or in a side-by-side window is never observed however long it stays there. Enumerating windows and taking the active tab of each non-minimized one approximates visibility using the permissions the observer already holds, with no content script. It does not detect occlusion: a window fully covered by another application still reports a normal state. Decide whether dwell accrues to every visible page at once or only to the focused one.
- Packaged (non-unpacked) distribution of the Chrome extension.
- Chrome observer unreachable-server indicator: change the extension logo (e.g. red dot/badge) whenever the service is unreachable, so the user can see at a glance that observations are being dropped.
- I want to make it obvious what the version is of the observer so that I cana recognize if the wrong one is installed
- Explain Chrome's local access permission before Rook triggers it: notify users why a WebMCP page needs to connect to the local Rook service and what Chrome's site permission grants. Decide the UI and trigger flow in a later task.
- Clicking on the Environment tab takes me back to the root environment page.
- Well-known skills RFC extras: redirect handling and caching/ETag behavior from the draft discovery RFC are deliberately not implemented (direct non-redirected responses only, no cache). Revisit only if publishers need them.
