# External observers

Observers discover environments/artifacts and report activations; the service owns persistence and recent-presence queries. No deactivation, presence reference counts, or failed-report queue. WebMCP document ownership is separate from presence.

## Chrome observation and discovery

Code: [`observers/chrome/src/worker.ts`](../observers/chrome/src/worker.ts), [`core.ts`](../observers/chrome/src/core.ts), and [`discovery.ts`](../observers/chrome/src/discovery.ts).

- Identity: `web:<host>/<path>`, normalized through URL parsing and path levels, without scheme/query/fragment/trailing slash. Origins and each path level have distinct identities.
- Events and wake-capable alarms re-query the actually focused normal window/tab. Settings are extension-local `servicePort` and `observerReactivatePeriodSeconds` (defaults 7665/60 seconds; minimum period 30).
- Only permitted HTTP(S), non-incognito surfaces are observed; the exact configured `http://127.0.0.1:<port>` origin is excluded. Complete tabs with no load record are eligible; focused-presence reporting accepts recorded 200/304 responses. Eligibility checks are in `worker.ts`; WebMCP owner election separately accepts 2xx/304 loads.
- Each hierarchy level runs independent concurrent `llms.txt` and well-known skills probes. The leaf reports even without hits; ancestors report only with artifacts. Started probes finish after focus changes without cancellation or reconciliation. There is no discovery cache.
- Reports supply capabilities plus URL/title/favicon metadata. Oversized discovered skill sets are trimmed from the end to fit the activation body; the leaf report and llms.txt are not dropped for skills.
- Successful activation responses trigger asynchronous [package injection](#injectable-webmcp-packages); installed tools prompt relay reconciliation.

### Well-known agent skills

[`agent-skills-index.ts`](../observers/chrome/src/agent-skills-index.ts) parses the 0.2.0 discovery index at `<level>/.well-known/agent-skills/index.json`. Probing nested paths is Rook behavior, not a publisher requirement. [`agent-skills.ts`](../observers/chrome/src/agent-skills.ts) fetches single files and tar.gz/ZIP archives; [`archive.ts`](../observers/chrome/src/archive.ts) coordinates bounded extraction.

- Direct successful responses only; redirects/HTML fallbacks are refused. Same-origin requests include credentials; cross-origin entries need their own host grant and omit credentials. HTTPS-to-HTTP downgrade and service-origin entries are rejected.
- SHA-256 checks raw bytes before decoding/extraction. Strict UTF-8 and matching frontmatter names are required. Integrity is not approval; discovered scripts are inert text.
- Archives require root `SKILL.md`; links, unsafe/colliding paths, binary files, invalid formats, and excessive expansion reject the whole skill. Failed entries do not discard other skills, llms.txt, or leaf presence.
- Per-request deadlines, per-level budgets, concurrency/byte/count limits bound work. Exact validation and limits live in the index, fetch, and archive modules, not this overview.

## Live WebMCP

[`webmcp-owner.ts`](../observers/chrome/src/webmcp-owner.ts) elects one eligible top-level document per normalized identity, retaining the first eligible owner. Duplicate tabs still report presence but do not get another relay. Closure/navigation/ineligibility transfers ownership. Chrome session storage retains tab/document/credential state across MV3 worker suspension. Sender checks revalidate document identity, host grants, incognito/service-origin exclusions, load state, and configured port.

Renderer injection/teardown does not block the serialized owner/message queue. At most one startup operation per tab is pending; discovery reads time out after three seconds and results older than five seconds are ignored. Empty pages get no persistent relay and can be rediscovered on reconciliation.

[`webmcp-page.ts`](../observers/chrome/src/webmcp-page.ts) prefers native `document.modelContext`; page-provided contexts use a main-world bridge. `getTools()` is filtered to `(tool.source ?? tool.window) === window`. Exact Tool objects remain in their execution realm; serializable descriptive fields cross transport. Each enumeration conservatively renews opaque registration IDs and retains the corresponding handles. Ordinary focus reconciliation does not re-enumerate a connected controller.

Toolchange work and diffs are serialized. Added/updated definitions and removed names carry consecutive revisions; reconnect starts from an empty catalog with a fresh credential. Invocation checks registration, revision, identity, and deadline before `executeTool`. Final-tool removal sends the emptying diff and closes the connection.

The isolated script uses extension messages and a document-bound runtime Port, never network access. [`webmcp-stream.ts`](../observers/chrome/src/webmcp-stream.ts) holds SSE fetch in the extension and forwards dispatch; validated results/diffs use the stored loopback destination and credential. The page needs no local-network grant. The main-world bridge carries only enumeration, exact-handle execution, and change notices; no credentials or extension operations.

Document Port pings every five seconds keep the MV3 worker active. Port loss or 45-second heartbeat silence closes transport; bounded backoff reconnects with fresh registration and never replays actions. SSE parsing is bounded; frozen/discarded renderers can lose availability. Executed results are submitted once, not retried. See [gateway routes and failure semantics](environment-service.md#live-webmcp-gateway).

## Injectable WebMCP packages

[`injector.ts`](../observers/chrome/src/injector.ts) validates the activated tab/document/identity and runs [`installPackage`](../observers/chrome/src/injectable-page.ts) through `chrome.scripting.executeScript` in the main world. It is separate from the relay; both share only `document.modelContext`.

- Store `tools.js` is an async body over `signal`: pass the provided AbortSignal to every registration, resolve once installed, and throw on failure. Use package-prefixed names; duplicate registration must not replace existing tools.
- When context is absent, evaluate the bundled pinned [polyfill](../observers/chrome/vendor/webmcp-polyfill/PROVENANCE.md); never replace native/page-provided support. Page CSP can forbid evaluating either script; no `userScripts` fallback exists.
- Document markers track package hash and installing/installed/gave-up state. The same hash is skipped; changed hashes/new documents allow another attempt. Each attempt has a ten-second timeout, aborts failed registrations, and retries with roughly 1/2/4/8/16/30-second delays.
- Installation success means script resolution, not tool-name verification. Retry diagnostics return to the extension when the loop ends; no script contents/arguments are logged.

## Chrome side panel

[`panel.ts`](../observers/chrome/src/panel.ts) hosts the existing client iframe and options page, with an outage/recovery card. It grants clipboard-write, follows the configured service port, and owns no observation state. Toolbar clicks open the panel in the same window.

## Mac observer

Code: [`observers/mac/Sources/`](../observers/mac/Sources/); build/lifecycle: [`scripts/mac-observer.sh`](../scripts/mac-observer.sh).

- Per-user Swift helper uses NSWorkspace notifications/frontmostApplication. Identity is case-preserving `mac:<bundleIdentifier>`; regular apps only, excluding system/login/lock and internal Rook namespaces. Metadata is a bounded display-name title or `{}`. No AX, window/document observation, native UI, execution bridge, or automatic login installation.
- [`Observation.swift`](../observers/mac/Sources/MacObserverCore/Observation.swift) samples startup, focus/termination, periodic refresh, wake/unlock/session activation. Sleep/lock/inactive sessions suppress reporting and cancel pending work. Generation checks reject stale completions; no history, replay, or deactivation.
- [`BundleDiscovery.swift`](../observers/mac/Sources/MacObserverCore/BundleDiscovery.swift) runs read-only on a utility queue after starting presence. It reads `Contents/Resources/Agent/agents.md`, `Agent/skills/<name>/SKILL.md` with supporting text files, and `.sdef` sources (including nested apps). Descriptor-relative `O_NOFOLLOW` traversal and entry/depth/byte/time bounds constrain reads; YAML/XML parsing never executes content.
- A second activation adds valid capabilities only while app/bundle/session/generation still match. Artifacts fail independently. Authored `applescript` skills take precedence over the generated dictionary index. No native llms.txt, App Intents, or legacy script formats.
- HTTP uses ephemeral sessions without cookies/cache/credential storage/proxies, a five-second deadline, refused redirects, and bounded request/response data. Configuration comes from the shared launcher resolution; Mac period defaults to 60 seconds without Chrome's minimum.
- Launcher/supervisor verify selected home/checkout/token/PID/start-time ownership; no name/port kills or forced SIGKILL. Diagnostics use bounded retained logs. See [`observers/mac/README.md`](../observers/mac/README.md) for lifecycle details.

Observer findings and reported dictionary paths are untrusted reference data, not action authorization. Automation permission belongs to the agent host. See [logging](logging.md) and [product behavior](../PRODUCT/environments.md).
