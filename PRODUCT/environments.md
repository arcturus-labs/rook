# Environments

An environment is a context the user is actually working in or interacting with: a website, a native or mobile application, a physical location, a real-life event, or a physical object. Objects such as a consumer EEG headset, 3D printer, espresso machine, or car can be environments in their own right, with their own state, instructions, and capabilities. The object is the context, not merely its companion app: an agent might read a printer's loaded filament and job status or help adjust an espresso machine's settings through the interfaces it exposes.

Chrome and Mac observers are implemented; physical objects, locations, events, and mobile-app observation remain future behavior.

## Hierarchy

Environments nest. A site, a project inside it, and a document inside that are distinct environments, and artifacts can hang off any level independently. The surface the user is on always becomes an environment, even with no artifacts; ancestor levels become environments only when they carry artifacts of their own. Web identity is `web:<host>/<path>` with no scheme: normalization lowercases the host, drops default ports, query strings, and fragments, and strips the trailing slash.

## Native application presence

The explicitly script-managed per-user Mac helper reports `mac:<bundleId>` for the current regular foreground app, even without capabilities. Metadata contains only its display-name `title` when available. NSWorkspace observation needs no Accessibility access and reads no windows, documents or application contents. System/login/lock and internal Rook surfaces are excluded; browser-app presence may coexist with Chrome page presence. The existing web client shows both.

Startup, focus changes and periodic refresh sample actual current focus only. Sleep, lock and inactive sessions suppress reporting; wake/unlock sample again. Failed reports are dropped, not replayed. Leaving/quitting an app or stopping the helper sends no deactivation; the app simply falls outside the service's activity window. No login startup or native UI is installed.

After presence, the helper reads the focused app's own bundle, read-only, and reports what its publisher shipped: `Contents/Resources/Agent/agents.md` (guidance, shown unchanged), `Contents/Resources/Agent/skills/<name>/SKILL.md` with supporting text files (ordinary skills), and one generated `applescript` skill indexing every `.sdef` in the bundle (including nested apps) by path with its declared suite names and descriptions. The generated skill points agents at the original `.sdef` files for commands, classes and parameters and carries a short note on foreground focus; it copies no dictionary content. A publisher skill named `applescript` is kept in preference to the generated one. The web client shows each dictionary's raw `.sdef` text, read from disk when viewed and never stored; a file that is gone shows as unavailable. Each artifact succeeds or fails alone; invalid ones never hide the others or app presence. Nothing is probed beyond the bundle (no native `llms.txt`, App Intents, legacy `.scriptSuite` or `.scpt`). Reported paths and metadata are untrusted reference data; they do not grant execution, and Automation permission belongs to the agent's host. Saved artifacts persist like others and are never cleared by absence; paths can go stale after an app update or removal.

## Attachments

Three artifact kinds attach to environments:

- **Capabilities** — agent skills, `llms.txt` documents, WebMCP bundles, and, for native applications, publisher `agents.md` guidance and an `applescript` dictionary index (described under the Mac observer above). A WebMCP bundle describes all reported tools of one page; it is materialized as a single-file agent skill (`SKILL.md`) from raw saved definitions. The Chrome observer discovers native tools from the live top-level document; agents invoke them through Rook in that document's browser session. Websites can also publish agent skills at `/.well-known/agent-skills/index.json`, as a single `SKILL.md` or as a `.tar.gz` or `.zip` archive holding the whole skill directory (references, scripts, text assets). The Chrome observer discovers them at every level of the URL hierarchy and verifies each against its SHA-256 digest before attaching it to that level; scripts are kept as inert text and never run. Archives containing binary files, links or unsafe paths are skipped whole, and a level attaches only as many archive skills as fit its size limits.
- **Reminders** — notes, to-dos, and standing instructions for working there.
- **Metadata** — descriptive facts about the environment (URL, title, icon).

Incoming public content never overwrites personal content; the two stay separate. POST and PUT activation preserve omitted artifacts and replace matching ordinary artifacts. WebMCP is excluded from activation; its live catalog and generated skill exist only for a connected observer session.

## Agent access

Agents discover environments through the API and read materialized files:

- `GET /rook/environments` lists recently active environments and their capabilities, most recently activated first. `active_within_seconds` overrides the default window; `has_artifacts=true` narrows the list to environments that have capabilities. By default nothing is filtered out.
- `GET /rook/environments/detail?environment_id=...` returns any saved environment's full capabilities, reminders, and metadata, whether or not it is currently active.
- Capabilities never depend on presence: an environment's files stay readable and its tools callable however long ago it was active.
- **Materialization** means producing agent-readable filesystem files from saved artifacts under `ROOK_HOME/{capabilities|reminders}`. It does not change active presence.

## Artifact stores and injectable WebMCP

Besides what an environment publishes, Rook can hold capabilities for an environment in **artifact stores**: plain directories (`ARTIFACT_STORES`; this checkout's `demo-artifact-store` and `ROOK_HOME/artifact-store` by default) whose `index.json` binds each artifact to environments with `.gitignore`-style patterns over the whole environment id (`web:site.example`, `web:site.example/**`, `web:github.com/**/main/*`). An environment's activation answers with the matching packages. For a `webmcp` entry, the Chrome observer injects the package's tools into the activated page, so a site that publishes no WebMCP tools of its own can still offer an agent live ones; Rook publishes them and generates their skill exactly as for a page's native tools. If the page has no WebMCP support of its own, the observer first installs a bundled, pinned fallback polyfill so the package can still register; a page's own native or page-provided support is always preserved untouched. Injection failures are retried for about a minute, then logged in the observer's console; the page and its own tools are never disturbed. Editing a package takes effect on the next page load. Authoring packages, remote stores and trust/approval of store content are future work; the shipped demo store carries a package for https://chimera-vocal-synth.vercel.app/.

## Lifecycle

The observer's only lifecycle responsibility is activation: it reports the focused surface and its artifact-bearing ancestors. Being active is not stored state but a time window: an environment is active while its latest activation is no older than `ENVIRONMENT_ACTIVATION_TTL_SECONDS` (30 minutes by default). Nothing expires or is collected; environments outside the window simply stop being listed while their saved details and materialized files remain available. Because the window is read from the database, a restart keeps whatever is still recent. Every visited surface is tracked, including ones with no artifacts. Leaving a page is not abandoning its concepts — conversation can continue from saved detail, and capabilities stay usable. There is no deactivation endpoint, no agent heartbeat, and detail reads never refresh presence.

Compaction guidance for agents (relevant IDs, task relevance, capability references, reminders, and known-ID recovery) lives in the shared persistent plugin instructions, not in per-environment state.

## Live WebMCP tools

One tab/document owns each normalized web identity. Duplicate tabs retain ordinary observation; ownership transfers when the owner closes or navigates. Tools are not inherited from ancestor URLs or iframes. Native browser support must be enabled; absent APIs report no tools. Only documents exposing native top-level tools receive the persistent connection script and need local access permission. Empty pages retain ordinary observation and are checked again on refresh. Removing the last tool clears the reported bundle and closes transport.

Saved definitions remain readable after the page closes but are not proof of availability. Failures use HTTP error statuses, not success responses: the Rook service reports its own availability and transport errors (page unavailable 503, tool unregistered 404, timeout 504, server busy 429, navigation or disconnect mid-call 409/503, malformed protocol requests 400). When the page actually runs a tool and that tool returns an error, it is a page-originated failure (500, or the site's own error code when recognized). Tool results conventionally carry `content` and optional `structuredContent`, but those conventions are not a validation contract: an unrecognized shape is still a successful tool execution. Calls never automatically replay on another document or reconnect; a timeout cannot prove rollback. Successful tool execution refreshes presence; failed calls, definition maintenance and connection heartbeats do not. Suspended/discarded tabs cannot guarantee availability. Tool descriptions are untrusted context, not action authorization; approval UX remains future work.

WebMCP tools are ephemeral live capabilities, not activation input or durable SQLite artifacts. Their generated skills disappear on disconnect/final removal. Calls require an exact opaque registration ID; a same-name replacement never inherits an old invocation. Native contexts are preferred; page-provided polyfills are consumed through a main-world bridge.
