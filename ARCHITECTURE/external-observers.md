# External observers

Observers identify environments and report activations/deactivations through the common environment API. Reports identify the environment and can include capabilities, reminders, and metadata; environment identity is independent of the observer. Observers do not own durable artifact storage or approval decisions.

## Nested observation

Environment identities are often hierarchical. The observer activates the full normalized identity even when it carries no artifacts, and separately activates ancestor levels only when an artifact was discovered at that level. Artifact-less ancestors are never invented. Composition across levels is the environment and artifact services' responsibility, not the observer's. This technique applies to all observers over hierarchical identities.

Observers reference-count active environments by environment ID rather than by surface, so an ancestor shared by several surfaces stays active until the last one leaves.

Discovering an artifact is never a precondition for reporting the surface the user is actually on. Whether a surface carries artifacts determines only whether its ancestors are activated.

## Chrome observer behavior

- **Identity:** `web:<host>/<path>`. The scheme is never part of the identity, so `http` and `https` for the same host and path are one environment. Normalization lowercases the host, drops default ports, query strings, and fragments, and strips the trailing slash, so `…/project-x/` and `…/project-x` are one environment.
- **Hierarchy:** for `https://example.org/project-x/doc-y`, the levels are the origin, `/project-x`, and `/project-x/doc-y`. Each level is probed at `<level>/llms.txt`.
- **Page eligibility:** the visited URL activates whatever its content type — HTML, plain text, and PDF all count as environments. A load that failed activates nothing. Eligibility comes from the main-frame request record: a completed tab whose recorded response was `2xx` or `304`, or for which no record exists because the navigation was served from cache or happened in-page. A pending or errored request is not eligible.
- **Discovery:** a single traversal drives a list of probes, each owning its relative path and its conversion into a capability. Additional artifact types are added as probe entries. `llms_txt` is the only type currently implemented.
- **Probe acceptance:** only a direct, non-redirected `2xx` response whose content type is `text/*` other than `text/html` becomes a capability. HTML served at a probe path, redirects, and errors yield nothing, so sign-in pages and soft 404s are not mistaken for artifacts.
- **Fetching:** the background service worker always fetches with credentials included, so logged-in users discover what they can actually see. Probes run in parallel under a fixed timeout. Capability results are cached by probe URL, hits and misses alike, under a configurable TTL bounded by the session-storage budget.
- **Lifecycle:** a surface activates as soon as it is observed. On leaving it, the observer compares how long it was focused against the attention threshold: shorter is a passing glance and is dropped, longer is retained and stays active. Both the activation dwell and the attention threshold are capped at 30 seconds because Chrome terminates an idle Manifest V3 service worker after roughly that long. Memberships persist in session storage.
- **Boundaries:** non-`http(s)` schemes, the Rook service's own loopback origin, and incognito windows are never observed. Chrome's own per-site access control is authoritative: a host the user has not granted is skipped silently rather than probed. The extension holds no separate exclusion list.
- **Presence reconciliation:** on startup and on service-port changes, the observer deactivates every active `web:` environment it does not currently hold a membership for. This clears presence orphaned by lost session state, and deliberately accepts that it also clears retained surfaces and any `web:` presence reported by another observer. Observer-scoped ownership in the service would remove that tradeoff.
- **Degradation:** when the service is unreachable the observation is logged and dropped. There is no retry queue, because a stale activation is worse than a missing one.

Chrome quitting or crashing sends no deactivation, leaving affected environments active until the service restarts or the observer next reconciles.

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
