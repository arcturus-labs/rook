# External observers

Observers identify environments and report activations/deactivations through the common environment API. Reports identify the environment and can include capabilities, reminders, and metadata; environment identity is independent of the observer. Observers do not own durable repository content or approval decisions.

## Nested observation

Environment identities are often hierarchical. The observer activates the full normalized identity even when it carries no artifacts, and separately activates ancestor levels only when an artifact was discovered at that level. Artifact-less ancestors are never invented. Composition across levels is the environment and artifact services' responsibility, not the observer's. This technique applies to all observers over hierarchical identities.

Observers reference-count active environments by environment ID rather than by surface, so an ancestor shared by several surfaces stays active until the last one leaves.

## Chrome observer behavior

- **Identity:** `web:<normalized URL>`. Normalization lowercases scheme and host, drops default ports, query strings, and fragments, and strips the trailing slash, so `…/project-x/` and `…/project-x` are one environment.
- **Hierarchy:** for `https://example.org/project-x/doc-y`, the levels are the origin, `/project-x`, and `/project-x/doc-y`. Each level is probed at `<level>/llms.txt`.
- **Discovery:** a single traversal drives a list of probes, each owning its relative path and its conversion into a capability. Additional artifact types are added as probe entries. `llms_txt` is the only type currently implemented.
- **Fetching:** the background service worker fetches with credentials included by default, so logged-in users discover what they can actually see; a setting switches to anonymous fetching. Probes run in parallel under a per-probe timeout, with a response size cap and a TTL cache covering both hits and misses.
- **Lifecycle:** configurable activation and deactivation dwell times, capped at 30 seconds because Chrome terminates an idle Manifest V3 service worker after roughly that long. Reference counts and pending deactivations persist in session storage and are reconciled on each wake-up.
- **Boundaries:** non-`http(s)` schemes, the Rook service's own loopback origin, and incognito windows are never observed; a user-editable denylist applies on top.
- **Degradation:** when the service is unreachable the observation is logged and dropped. There is no retry queue, because a stale activation is worse than a missing one.

Chrome quitting or crashing sends no deactivation, leaving affected environments active until the service restarts. The planned service-side inactivity timeout addresses this.

## Chrome observer

Code: [`observers/chrome/`](../observers/chrome/).

- A Chrome extension observes visited websites and reports `web:` environments.
- Discovers published capability information such as `llms.txt`, well-known agent files, and A2A agent cards.
- Supplies discovered information to the environment service.

## Mac observer

Code: [`observers/mac/`](../observers/mac/).

- Uses macOS accessibility to identify applications and report `mac:` environments.
- Preserves useful application context such as workspaces, vaults, and projects.

## Future work

- Add more observers, including application-specific observers and participating environments.
- Extend observers to publish state changes to the environment service alongside activations and deactivations.
- Implement access boundaries for observation, data sharing, and capability use, including permissions and review of discovered content. Logged-in browser access does not imply blanket authorization.
