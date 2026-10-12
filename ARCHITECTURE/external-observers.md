# External observers

Observers identify environments and report activations through the common environment API. Reports identify the environment and can include capabilities, reminders, and metadata; environment identity is independent of the observer. Observers do not own durable artifact storage or approval decisions. There is no deactivation report: the observer's only lifecycle responsibility is activation, and the service owns expiry.

## Nested observation

Environment identities are often hierarchical. The observer activates the full normalized identity even when it carries no artifacts, and separately activates ancestor levels only when an artifact was discovered at that level. Artifact-less ancestors are never invented. Composition across levels is the environment and artifact services' responsibility, not the observer's. This technique applies to all observers over hierarchical identities.

Observers keep no reference counts, history, or retained memberships. Each observation of the currently focused surface is independent; started probes finish and report even after focus changes.

Discovering an artifact is never a precondition for reporting the surface the user is actually on. Whether a surface carries artifacts determines only whether its ancestors are activated.

## Chrome observer behavior

- **Identity:** `web:<host>/<path>`. The scheme is never part of the identity, so `http` and `https` for the same host and path are one environment. Normalization lowercases the host, drops default ports, query strings, and fragments, and strips the trailing slash, so `…/project-x/` and `…/project-x` are one environment.
- **Hierarchy:** for `https://example.org/project-x/doc-y`, the levels are the origin, `/project-x`, and `/project-x/doc-y`. Each level is probed at `<level>/llms.txt`.
- **Page eligibility:** the visited URL activates whatever its content type — HTML, plain text, and PDF all count as environments. A load that failed activates nothing. Eligibility comes from the main-frame request record: a completed tab whose recorded response was `2xx` or `304`, or for which no record exists because the navigation was served from cache or happened in-page. A pending or errored request is not eligible.
- **Discovery:** a single traversal drives a list of probes, each owning its relative path and its conversion into a capability. Additional artifact types are added as probe entries. `llms_txt` is the only type currently implemented.
- **Probe acceptance:** only a direct, non-redirected `2xx` response whose content type is `text/*` other than `text/html` becomes a capability. HTML served at a probe path, redirects, and errors yield nothing, so sign-in pages and soft 404s are not mistaken for artifacts.
- **Fetching:** the background service worker always fetches with credentials included, so logged-in users discover what they can actually see. Each hierarchy level is probed independently and concurrently under a fixed timeout; one slow or failing ancestor never blocks another level. There is no discovery cache.
- **Reporting:** each level reports once after its own probe finishes. The focused leaf always reports; ancestors report only when discovery finds content there. Started probes finish independently after focus changes, with no cancellation or reconciliation.
- **Lifecycle:** a surface activates as soon as it is observed — no dwell period. Every `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60; Chrome alarms fire at most every 30 seconds, so smaller values use 30), a wake-capable alarm re-queries the actual focused tab and observes that hierarchy again. Startup does the same. Previously viewed pages are never replayed. The observer keeps no history and sends no deactivation; presence expires server-side.
- **Discovery:** each hierarchy level runs `probe_and_report(url, report_even_if_no_artifacts_present)` with the flag set only for the leaf.
- **Boundaries:** non-`http(s)` schemes, the exact configured service origin (`http://127.0.0.1:<service-port>`), and incognito windows are never observed. Chrome's own per-site access control is authoritative: a host the user has not granted is skipped silently rather than probed. The extension holds no separate exclusion list.
- **Degradation:** when the service is unreachable the observation is logged and dropped. There is no retry queue, because a stale activation is worse than a missing one.
- **Side panel:** clicking the toolbar icon opens a native side panel beside the focused page in the same window. The panel hosts the existing Rook client in an iframe and reuses the observer options page in a second tab, so client and settings logic are not duplicated. The client iframe is pointed at the configured service only while it is reachable, with an explicit outage/recovery card while settings stay editable offline. The panel owns no observation, probing, or activation state.

Chrome quitting or crashing sends nothing, leaving affected presence to server-side expiry.

## Chrome observer

Code: [`observers/chrome/`](../observers/chrome/).

- A Chrome extension observes visited websites and reports `web:` environments.
- Discovers published capability information. `llms.txt` is the only implemented discovery format; well-known agent files, A2A agent cards, and similar formats are future work, not current behavior.
- Supplies discovered information to the environment service.

## Mac observer

Code: [`observers/mac/`](../observers/mac/).

- Uses macOS accessibility to identify applications and report `mac:` environments.
- Preserves useful application context such as workspaces, vaults, and projects.

## Future work

- Add more observers, including application-specific observers and participating environments.
- Implement access boundaries for observation, data sharing, and capability use, including permissions and review of discovered content. Logged-in browser access does not imply blanket authorization.
