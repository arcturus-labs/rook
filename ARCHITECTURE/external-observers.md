# External observers

Observers identify environments and report activations through the common environment API. Reports identify the environment and can include capabilities, reminders, and metadata; environment identity is independent of the observer. Observers do not own durable artifact storage or approval decisions. There is no deactivation report: the observer's only lifecycle responsibility is activation, and the service owns expiry.

## Nested observation

Environment identities are often hierarchical. The observer activates the full normalized identity even when it carries no artifacts, and separately activates ancestor levels only when an artifact was discovered at that level. Artifact-less ancestors are never invented. Composition across levels is the environment and artifact services' responsibility, not the observer's. This technique applies to all observers over hierarchical identities.

Presence observation keeps no reference counts, history, or retained memberships. WebMCP separately retains live document ownership for routing, not presence. Each observation of the currently focused surface is independent; started probes finish and report even after focus changes.

Discovering an artifact is never a precondition for reporting the surface the user is actually on. Whether a surface carries artifacts determines only whether its ancestors are activated.

## Chrome observer behavior

- **Identity:** `web:<host>/<path>`. The scheme is never part of the identity, so `http` and `https` for the same host and path are one environment. Normalization lowercases the host, drops default ports, query strings, and fragments, and strips the trailing slash, so `…/project-x/` and `…/project-x` are one environment.
- **Hierarchy:** for `https://example.org/project-x/doc-y`, the levels are the origin, `/project-x`, and `/project-x/doc-y`. Each level is probed at `<level>/llms.txt` and `<level>/.well-known/agent-skills/index.json`.
- **Page eligibility:** the visited URL activates whatever its content type — HTML, plain text, and PDF all count as environments. A load that failed activates nothing. Eligibility comes from the main-frame request record: a completed tab whose recorded response was `2xx` or `304`, or for which no record exists because the navigation was served from cache or happened in-page. A pending or errored request is not eligible.
- **Discovery:** a single traversal drives independent probe modules, each owning one published convention and returning ordinary capabilities. `llms.txt` and well-known agent skills are separate modules under that shared coordination; modules run concurrently per level and are isolated, so one failing or empty convention never discards another's results. Both use ancestor probes; WebMCP discovery is restricted to the live owner document and is not a probe.
- **Probe acceptance:** only a direct, non-redirected `2xx` response whose content type is `text/*` other than `text/html` becomes a text capability; a discovery index additionally requires `application/json`. HTML served at a probe path, redirects, and errors yield nothing, so sign-in pages and soft 404s are not mistaken for artifacts.
- **Fetching:** the background service worker fetches same-origin artifacts with credentials included, so logged-in users discover what they can actually see. Each hierarchy level is probed independently and concurrently under a fixed per-request timeout and a total per-level budget; one slow or failing ancestor never blocks another level. There is no discovery cache.

### Well-known agent skills

Each level is probed at `<level>/.well-known/agent-skills/index.json`. The root endpoint follows Cloudflare's draft Agent Skills Discovery convention (version 0.2.0); probing nested levels is Rook's deliberate extension, matching llms.txt, not a claim that publishers must expose path-scoped indexes. Rook is not a full RFC client: it keeps its own no-cache, direct-response semantics and does not implement redirect or caching behavior from the draft.

- **Schema:** `$schema` must equal `https://schemas.agentskills.io/discovery/0.2.0/schema.json` exactly; an opaque identifier is not pattern-matched. Unknown fields are ignored. Entries are validated for name, description, type, URL and digest; names are the same ones the environment API accepts, so an entry the service would refuse is never fetched. Duplicate names keep the first.
- **Distribution:** only `skill-md` entries are fetched. `archive` entries are skipped by name alone and never downloaded; archive support is separate future work.
- **Integrity:** the artifact's raw bytes are hashed with SHA-256 and compared to the entry's required `sha256:<64 lowercase hex>` digest *before* any decoding or byte-order-mark removal. A missing, malformed or mismatching digest rejects that entry; nothing is accepted unverified. A matching digest proves only that the bytes are the ones the index named — it is not approval, and nothing discovered is executed.
- **Validation:** the decoded document must be strict UTF-8 with frontmatter whose declared name is valid and agrees with the index name, so a published entry cannot claim another skill's identity. Frontmatter is accepted only when it is understood completely — a flat map of single-line keys, including quoted scalars, flow collections and block scalars — because a header the service's YAML parser would read differently or reject would fail the whole level's activation. Unrecognized frontmatter drops that skill only.
- **Isolation:** an unusable entry, artifact, digest, redirect, HTML fallback, HTTP error or timeout affects only that skill. Valid skills, `llms.txt` and the leaf report are unaffected.
- **URL and credential boundaries:** entry URLs resolve against the index URL. Non-`http(s)` schemes, embedded credentials, over-long URLs and an HTTPS index pointing at plain HTTP are rejected, as is any URL on the configured Rook service origin. A cross-origin artifact requires its own Chrome host grant and is fetched with credentials omitted: a granted observed origin is not blanket reach.
- **Bounds:** at most 200 listed entries are scanned and 20 single-file skills taken per level (so archive-heavy indexes do not crowd out skills), 256 KiB per index, 64 KiB per artifact, 256 KiB of skills per level, four concurrent downloads, and a 10-second per-level budget. Oversized or late results are dropped, never truncated.
- **Reported capabilities:** each accepted skill is an ordinary `{type: 'skill', files: {'SKILL.md': …}}` capability on the level that published it. There is no new endpoint, schema, approval flow, discovery cache or server-side scouting service. Activation preserves omitted saved skills, so a vanished website skill is retained rather than deleted.
- **Reporting:** each level reports once after its own probes finish. The focused leaf always reports; ancestors report only when discovery finds content there. Started probes finish independently after focus changes, with no cancellation or reconciliation. Serialized activation bodies stay under the service's 1 MiB limit by dropping discovered skills from the end of the index order; a level's report and its `llms.txt` are never dropped to make room.
- **Lifecycle:** a surface activates as soon as it is observed — no dwell period. Every `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60; Chrome alarms fire at most every 30 seconds, so smaller values use 30), a wake-capable alarm re-queries the actual focused tab and observes that hierarchy again. Startup does the same. Previously viewed pages are never replayed. The observer keeps no history and sends no deactivation; presence expires server-side.
- **Discovery:** each hierarchy level runs `probe_and_report(url, report_even_if_no_artifacts_present)` with the flag set only for the leaf.
- **Boundaries:** non-`http(s)` schemes, the exact configured service origin (`http://127.0.0.1:<service-port>`), and incognito windows are never observed. Chrome's own per-site access control is authoritative: a host the user has not granted is skipped silently rather than probed. The extension holds no separate exclusion list.
- **Degradation:** when the service is unreachable the observation is logged and dropped. There is no retry queue, because a stale activation is worse than a missing one.
- **Side panel:** clicking the toolbar icon opens a native side panel beside the focused page in the same window. The panel hosts the existing Rook client in an iframe and reuses the observer options page in a second tab, so client and settings logic are not duplicated. The client iframe is pointed at the configured service only while it is reachable, with an explicit outage/recovery card while settings stay editable offline. The panel owns no observation, probing, or activation state.

Chrome quitting or crashing sends nothing, leaving affected presence to server-side expiry.

## Chrome observer

Code: [`observers/chrome/`](../observers/chrome/).

- A Chrome extension observes visited websites and reports `web:` environments.
- Discovers published capability information. `llms.txt`, well-known single-file agent skills and native WebMCP tools are implemented; well-known skill archives, arbitrary `AGENTS.md` files and A2A agent cards remain future work.
- Supplies discovered information to the environment service.

## Mac observer

Code: [`observers/mac/`](../observers/mac/).

- Uses macOS accessibility to identify applications and report `mac:` environments.
- Preserves useful application context such as workspaces, vaults, and projects.

## Future work

- Add more observers, including application-specific observers and participating environments.
- Implement access boundaries for observation, data sharing, and capability use, including permissions and review of discovered content. Logged-in browser access does not imply blanket authorization.

## Native WebMCP owner lifecycle

The `scripting` permission injects only into the elected top-level owner. Election shares the ordinary normalized web identity (scheme/query/fragment variants share an owner), preserves the first eligible owner, and transfers to an already-open eligible duplicate after closure/navigation. Chrome tab plus document IDs bind ownership; session storage survives MV3 worker suspension. Reconciliation rechecks host grants, incognito/service-origin exclusions and failed loads. Duplicate tabs retain normal focus observation but get no WebMCP script. Injection and teardown run independently of the serialized ownership/message queue: a frozen renderer can leave scripting pending without blocking other documents or registration. At most one discovery/startup operation is pending per tab in a worker lifetime, including across navigation; a stalled renderer cannot accumulate repeated jobs for that tab. Native tool reads time out after three seconds; discovery results older than five seconds are ignored. Sender validation rejects late unowned registrations.

A short-lived network-free isolated-world probe checks the elected live document before injecting the persistent connection script. Empty, unsupported, polyfill-only and frame-only documents get no full script or page-origin loopback request. Discovery results revalidate elected ownership, live document identity and port; the transport rechecks tools before registration and SSE. Subsequent reconciliation discovers tools registered later. Removing the final tool sends the empty snapshot and closes transport after the worker acknowledges it; refresh also checks an existing controller on an empty page.

Native `document.modelContext` is visible in the isolated world and shares the document tool map with the page. `getTools()` includes frame tools, so discovery and invocation filter `tool.window === window`. Serializable name/description/title/schema/annotations/origin are copied, never window handles or callbacks. `executeTool` receives the selected RegisteredTool object, not a name. Unsupported APIs and the invisible main-world library polyfill yield no tools without breaking ordinary observation. Local Chrome QA requires `--enable-features=WebMCP`; version alone is insufficient.

Focused observation, toolchange and reconnection refresh complete snapshots. Serialized worker forwarding checks sender extension, top-level frame, current tab/document/identity, credential and monotonically increasing snapshot revision, preventing stale reports from replacing a new owner's definitions. This maintenance does not reactivate an unfocused environment.

The content script, not the MV3 worker, holds SSE. Public pages may require Chrome local/loopback access permission for the connection to Rook; extension site access and native WebMCP support are separate prerequisites. On failure it closes EventSource before one custom retry loop with bounded exponential backoff/jitter (nominal 0.5–30 seconds). A heartbeat watchdog handles silent/sleep-like failures; stale dispatch deadlines are checked before execution. Reconnection re-registers through the trusted worker and never replays actions. Suspended/discarded documents cannot promise continuous availability; recovery occurs when execution resumes. Browser diagnostics record disconnect/reconnect counts and downtime, never tool data.
