# Environments

An environment is a surface the user is actually working in: a website, a native
application, and eventually a location or event in the real world. Only web
environments have an implemented observer today; native applications, locations,
and events are future examples, not current behavior.

## Hierarchy

Environments nest. A site, a project inside it, and a document inside that are
distinct environments, and artifacts can hang off any level independently. The
surface the user is on always becomes an environment, even with no artifacts;
ancestor levels become environments only when they carry artifacts of their own.
Web identity is `web:<host>/<path>` with no scheme: normalization lowercases the
host, drops default ports, query strings, and fragments, and strips the trailing
slash.

## Attachments

Three artifact kinds attach to environments:

- **Capabilities** — agent skills, `llms.txt` documents, and WebMCP bundles. A WebMCP bundle describes all reported tools of one page; it is materialized as a single-file agent skill (`SKILL.md`) from raw saved definitions. The Chrome observer discovers native tools from the live top-level document; agents invoke them through Rook in that document's browser session. Websites can also publish agent skills at `/.well-known/agent-skills/index.json`, as a single `SKILL.md` or as a `.tar.gz` or `.zip` archive holding the whole skill directory (references, scripts, text assets). The Chrome observer discovers them at every level of the URL hierarchy and verifies each against its SHA-256 digest before attaching it to that level; scripts are kept as inert text and never run. Archives containing binary files, links or unsafe paths are skipped whole, and a level attaches only as many archive skills as fit its size limits.
- **Reminders** — notes, to-dos, and standing instructions for working there.
- **Metadata** — descriptive facts about the environment (URL, title, icon).

Incoming public content never overwrites personal content; the two stay separate. POST and PUT activation preserve omitted artifacts and replace matching ordinary artifacts. For WebMCP, POST supplies a full bundle snapshot (an empty tools list clears it: a bundle with no tools is never listed as a capability and its materialized skill is removed, including empty bundles saved earlier); PUT merges tools by exact name, replacing matching definitions and preserving other tools.

## Agent access

Agents discover environments through the API and read materialized files:

- `GET /rook/environments` lists active environments and their capabilities.
- `GET /rook/environments/detail?environment_id=...` returns any saved
  environment's full capabilities, reminders, and metadata, active or inactive.
- **Materialization** means producing agent-readable filesystem files from saved
  artifacts under `ROOK_HOME/{capabilities|reminders}`. It does not change active
  presence.

## Lifecycle

The observer's only lifecycle responsibility is activation: it reports the focused
surface and its artifact-bearing ancestors. The service owns expiry through
periodic garbage collection: environments not reported within
`ENVIRONMENT_ACTIVATION_TTL_SECONDS` leave the in-memory active set while their
saved details and materialized files remain available. Restart always starts with
an empty active set. Leaving a page is not abandoning its concepts — conversation
can continue from saved detail after expiry. There is no deactivation endpoint,
no agent heartbeat, and detail reads never refresh presence.

Compaction guidance for agents (relevant IDs, task relevance, capability
references, reminders, and known-ID recovery) lives in the shared persistent
plugin instructions, not in per-environment state.

## Live WebMCP tools

One tab/document owns each normalized web identity. Duplicate tabs retain ordinary observation; ownership transfers when the owner closes or navigates. Tools are not inherited from ancestor URLs or iframes. Native browser support must be enabled; absent APIs report no tools. Only documents exposing native top-level tools receive the persistent connection script and need local access permission. Empty pages retain ordinary observation and are checked again on refresh. Removing the last tool clears the reported bundle and closes transport.

Saved definitions remain readable after the page closes but are not proof of availability. Failures use HTTP error statuses, not success responses: the Rook service reports its own availability and transport errors (page unavailable 503, tool unregistered 404, timeout 504, server busy 429, navigation or disconnect mid-call 409/503, malformed protocol requests 400). When the page actually runs a tool and that tool returns an error, it is a page-originated failure (500, or the site's own error code when recognized). Tool results conventionally carry `content` and optional `structuredContent`, but those conventions are not a validation contract: an unrecognized shape is still a successful tool execution. Calls never automatically replay on another document or reconnect; a timeout cannot prove rollback. Successful tool execution refreshes presence; failed calls, definition maintenance and connection heartbeats do not. Suspended/discarded tabs cannot guarantee availability. Tool descriptions are untrusted context, not action authorization; approval UX remains future work.
