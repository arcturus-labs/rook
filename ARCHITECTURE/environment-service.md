# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Maintains active environments in memory and coordinates saved artifacts through the [artifact service](artifact-service.md).

**Boundary:** active presence, activation/expiry semantics, and composition of incoming + saved artifacts live here. Durable storage, versioning/comparison, approvals, and personal-content write-back live in the artifact service. Ambiguous cases get a matching note in both docs.

Local TypeScript service using Node.js, Fastify, HTTP, and JSON.

## Configuration

Node >=24; loopback `127.0.0.1` only. Defaults: `ROOK_HOME=~/.rook`, `ROOK_PORT=7665`, `LOG_LEVEL=info`. JSON bodies are limited to 1 MiB.

Precedence: actual environment > repository-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Resolve home from environment/`.env` first; expand leading `~`, normalize relative paths against the process working directory. YAML supports `ROOK_PORT`, `LOG_LEVEL`, `ENVIRONMENT_ACTIVATION_TTL_SECONDS`, `ENVIRONMENT_GC_RUN_PERIOD_SECONDS`, and the Mac-observer-only `OBSERVER_REACTIVATE_PERIOD_SECONDS`; no `ROOK_ROOT` alias. Port must be an integer 1–65535; log level one of fatal/error/warn/info/debug/trace/silent; timing settings must be positive whole seconds that fit the Node timer range (≤ 2147483, i.e. 2^31-1 ms). Malformed YAML, unknown YAML keys, invalid effective values, and invalid home syntax fail startup with generic config errors (not file contents). A missing `config/settings.yml` is created with all-commented defaults on configuration read; existing files are never rewritten.

```yaml
ROOK_PORT: 17665
LOG_LEVEL: info
# Seconds since the latest successful activation after which an environment
# becomes eligible for removal from the in-memory active set. Saved records
# and files are not deleted.
ENVIRONMENT_ACTIVATION_TTL_SECONDS: 600
# Seconds between garbage-collection runs. Removal happens on a run, never at
# an individual environment's deadline.
ENVIRONMENT_GC_RUN_PERIOD_SECONDS: 60
```

The Mac observer resolves the same sources and accepts `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60, positive whole seconds ≤ 2147483, no Chrome alarm minimum). Only observer startup validates this effective value; an invalid observer-only value does not prevent service startup. Other unknown YAML keys remain errors. Chrome continues to use extension storage for its observer period.

[Scripts](../scripts/README.md) manage owned instances and isolated public seeds. Built browser assets are served at `/rook/client/`; no old API routes or compatibility redirects remain. Managed instances additionally expose `/rook/managed-instance` only to their private instance token, for startup/seed identity verification; it is not an environment API.

## API

| Method | Route |
| --- | --- |
| POST / PUT | `/rook/environments/activate` |
| GET | `/rook/environments?active=true&inactive=false` |
| GET | `/rook/environments/detail?environment_id=...` |

Responses include `x-request-id` for log correlation. Activation returns 204; invalid input 400; missing details 404. There is no deactivation route: it was deleted, not deprecated.


`activate(environment_id, capabilities?, reminders?, metadata?)`

| Argument | Meaning |
| --- | --- |
| `environment_id` | Required string; type-prefixed identity such as `mac:<identifier>` or `web:<URL>`. |
| `capabilities` | Optional structured capabilities: `skill` with `files`, `llms_txt` with `text`, `agents_md` with `text`, one `webmcp` bundle with `tools`, or one `applescript` index with `application_name` and `sources`. Other types are rejected. |
| `reminders` | Optional long string of environment-specific instructions, similar to AGENTS.md. |
| `metadata` | Optional arbitrary environment information. |

No capability or reminder edit/write endpoint. Content supplied during activation is distinct from subsequent editing.

### List environments

`list_environments(active=true, inactive=false)`

- `active`: Boolean; include active environments. Defaults to `true`.
- `inactive`: Boolean; include saved environments not currently active. Defaults to `false`.
- With no arguments, return all active environments. Both flags true returns the union; both false returns `{}`.
- Return a dictionary keyed by environment ID, with each value describing that environment's capabilities. Capabilities carry their stored artifact `name`: `{type, name, path}` plus the SKILL.md `header` for skills and generated WebMCP skills. Names are skill frontmatter names, `llms.txt`, or `webmcp`. WebMCP paths point to the generated `webmcp` skill directory, not individual tools. The detail response adds ordinary skill `files`, llms.txt `text`, or raw WebMCP `tools`; generated WebMCP text is not duplicated in detail. Existing capability response shapes are unchanged. The client renders bundle headers and raw tool definitions.

Agents and the Rook client use this endpoint directly.

### Get environment

`get_environment(environment_id)` returns any saved environment's full capabilities, reminders, and metadata, active or inactive. Capabilities carry their stored artifact `name` plus materialized `path` (skill `files`, llms.txt or agents.md `text`, raw WebMCP `tools`, or raw AppleScript `sources` with `.sdef` `contents` included); reminders are an array of `{name, personal, text, path}`. The Rook client uses it for environment details; agents primarily read exposed capability and reminder files.

### Native capabilities: `agents_md` and `applescript`

- `agents_md`: exact well-formed Unicode text, at most 256 KiB UTF-8, no NUL; materialized unchanged as `agents.md`. List entries carry `{type, name: "agents.md", path}`; detail adds `text`.
- `applescript`: raw `{application_name, sources}` where each source has absolute `path`, `relative_path`, `component`, `suites` (`name`, optional `description`) and `includes`; at most 100 sources and 512 KiB serialized. SQLite stores only these facts. Materialization renders a deterministic `applescript/SKILL.md` (`name: applescript`) listing source paths and declared suites, directing the agent to the `.sdef` files and carrying a short foreground-focus primer; no dictionary copies, commands or classes. Only `SKILL.md` exists in the tree. List entries carry the generated `header`; detail returns the raw sources, each with the raw `.sdef` text as `contents`, read at request time and never stored. A source's `contents` is omitted when the file is missing, a symlink, not a regular file, over 4 MiB, not strict UTF-8, or past an 8 MiB response budget. Detail never returns generated skill text. An empty `sources` list hides the capability and removes the tree. Paths are historical pointers and untrusted reference data.
- A generated `applescript` that would collide with an authored skill of that name (including a retained one) rejects the whole request before persistence.
- Schema v4 widens the artifacts type CHECK through the same transactional rebuild as v3; older binaries cannot open it. The SPA host serves client direct routes `environments/<id>/agents.md` and `/applescript`.

### WebMCP bundle validation and materialization

Supply `{ "type": "webmcp", "tools": [...] }` as one capability. Each tool has a nonempty exact `name` and string `description`; `inputSchema` is optional. Boolean schemas are supported. Complete definitions, including serializable descriptive fields such as annotations and outputSchema, are retained. Execute callbacks and window handles are not accepted (`execute` and `window` fields are rejected).

The HTTP body limit is 1 MiB. A resulting WebMCP bundle (including after PUT merge) is limited to 256 tools and 1 MiB serialized JSON; tool names are at most 1024 UTF-8 bytes and JSON nesting at most 64 levels. Duplicate tool names/bundles, malformed JSON, non-JSON values, ill-formed Unicode and invalid schemas are rejected before committing any supplied artifact. Schemas receive structural metaschema validation: default draft 2020-12, or explicit draft-07, 2019-09 or 2020-12 dialects. Unknown dialects are rejected. Rook does not compile site schemas, validate argument instances, resolve references or fetch remote schemas during activation.

SQLite stores the raw bundle only. Materialization renders a deterministic single `SKILL.md` file — the complete JSON definitions and input schemas are inlined, with tool-named sections and `environment_id`/`tool_name`/`args`-ordered invocation templates using the resolved service port. Activation (including omitted-artifact reactivation) regenerates from saved definitions; reads do not rewrite files or refresh presence. After a port change, saved files use the old port until the next activation regenerates them. The generated invocation route `/rook/webmcp/call-tool` dispatches to the live owner document as described below.

## Behavior

- POST and PUT activation upsert supplied public artifacts by `(type, name, personal)` and mark the environment active in memory. Omitted artifacts remain saved; updating skill A does not remove skill B. Both methods replace matching ordinary artifacts completely (including metadata objects, not field-level merge). POST replaces a supplied WebMCP bundle completely; PUT merges its tools by exact name, replacing the entire matching definition and retaining omitted tools. POST of `tools: []` clears that bundle; PUT of `tools: []` adds nothing. Neither method deletes unrelated artifacts or overwrites personal content. Read/merge/write runs under one SQLite write transaction; failed validation rolls back all supplied changes.
- Omitted fields, empty capability arrays, and empty reminder strings leave saved artifacts unchanged. Nonempty reminders replace the observer reminder; supplied metadata replaces its object, including `{}`.
- Environment directories use reversible encoding of the environment ID, not lossy slugs or hash suffixes. Ordinary capability paths remain unchanged. The generated WebMCP skill occupies the `webmcp` skill directory (`capabilities/<encoded-id>/webmcp/` or `<encoded-id>/personal/webmcp/`); the accepted small chance of colliding with an ordinary skill also named `webmcp` is documented, not guarded. The generated tree contains only `SKILL.md`; replaced trees remove every old generated file. Symlink checks and path limits also apply to generated files. This is per-artifact replacement, not a transaction across SQLite and every filesystem artifact.
- Combine incoming capabilities, reminders, and metadata with their saved counterparts, preserving provenance and approval status.
- Expose capabilities and reminders under `ROOK_HOME/{capabilities|reminders}` for agent filesystem access.
- Materialized capability/reminder root directories use `0300` (owner write/traverse, no listing), enforced on new and existing roots at startup. Descendants retain `0700`; API-returned paths remain readable. Owner shell/Finder listings also fail. This is an accident barrier, not a same-user sandbox: the owner can change permissions. Disposable-home cleanup must restore owner read on these two roots before recursive removal; do not loosen them during normal operation. Symlinked roots are rejected before permission changes.
- Activation records `last_activation_requested_at` and `activation_session_count` on the environment row, atomically, only after persistence and materialization succeed. The counter increments only when the ID was absent from the in-memory active set; refreshes update the timestamp alone. Failed activations write no bookkeeping.
- Garbage collection runs every `ENVIRONMENT_GC_RUN_PERIOD_SECONDS`, looks up persisted timestamps for active IDs through the repository layer (no in-memory timestamp map, no per-environment timers, no lazy removal on reads), and removes IDs whose elapsed time strictly exceeds `ENVIRONMENT_ACTIVATION_TTL_SECONDS`. Removal clears presence only; saved environments, artifacts, and materialized files remain. Reactivation before a run refreshes the session; after removal it starts a new session.
- Restart retains database and files; the active set always starts empty. Persisted timestamps never restore presence.
- New databases use schema v4 (see native capabilities above). Existing v2 and v3 databases upgrade transactionally by rebuilding only the artifacts table to add `webmcp` to its type CHECK; exact raw rows, public/personal identities, primary/foreign keys, JSON checks and environment lifecycle bookkeeping are preserved. Version advances only on successful commit; upgrade failure rolls back. This narrow v2→v3 upgrade is not general migration support. Schema v1 and unknown versions remain rejected. Only v1 adoption requires the pre-existing explicit reset procedure: stop Rook, back up then remove `rook.sqlite` (+ `-wal`/`-shm`), and reload observers/seeds. Never reset a v2 database to add WebMCP. Startup never deletes database files.
- SQLite is the source of truth; files are generated copies. Activation succeeds only after persistence and materialization succeed. Materialization failure retains saved data for retry and does not newly advertise an incomplete environment.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Persist only environments that have attached artifacts; activation-only visits with no artifacts are transient state, not durable records.
- Propagate edits to writable personal skills back to durable storage. (Storage owned by the artifact service; this service triggers, does not implement.)
- Add richer environment lookup, including search.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.

## WebMCP transport

- Agent `POST /rook/webmcp/call-tool` takes `{environment_id, tool_name, args}` (`args` defaults to `{}`). HTTP 200 with `"isError": false` means the tool ran; failures use HTTP statuses with a structured `{isError, code, message, httpStatus, retryable}` body. Rook itself reports `page_unavailable` (503), `tool_unavailable` (404), `timeout` (504), `busy` (429), `navigation`/`disconnect` (409/503); a tool that actually ran and returned an error is page-originated (500, or the site's own code when recognized). Native string results are best-effort JSON-decoded, so an unrecognized shape still counts as success. Malformed protocol requests return 400. Availability, missing tool, invalid input, tool exception, navigation, timeout and disconnect are all reachable error categories across the two sources.
- Observer `POST /rook/webmcp/register` replaces an environment's owner registration and issues a random bearer credential. Registrations expire after 60 seconds unless connected. `POST /rook/webmcp/release` requires the current credential. Registration and invocation are not arbitrary-origin browser APIs: browser origins are rejected (extension origins are allowed only for observer registration/release), and Host must be loopback `127.0.0.1` to prevent DNS rebinding. Same-user local processes and installed extensions remain trusted; this is not an approval system.
- The isolated content script holds `GET /rook/webmcp/events?environment_id=...&document_token=...`. This token-protected SSE route and result/snapshot routes permit CORS for page access. EventSource cannot set a custom authorization header, so its credential occurs in the network URL; Rook excludes request URLs/bodies/headers from logs and never publishes it in page DOM/window messages.
- Each call gets a unique ID bound to the current connection. `POST /rook/webmcp/result` requires that ID and credential; forged, duplicate, late and superseded results return 409. There are at most 256 registrations and 128 pending calls, with a 30-second call deadline. Ownership replacement, disconnect and pre-shutdown cleanup settle pending calls; calls are never queued or replayed. A result does not imply rollback after a timeout/disconnect.
- Complete raw snapshots use credential-checked `PUT /rook/webmcp/tools`, replacing the bundle through the shared artifact handler without changing presence. This is snapshot maintenance, distinct from the tool-name merge semantics of `PUT /rook/environments/activate`.
- Only successful execution refreshes existing lifecycle bookkeeping/session counts, including an expired-but-connected environment. Errors, heartbeats, reconnects and definition snapshots never refresh presence. Service restart restores saved artifacts but no active presence or transport registrations.
- SSE heartbeats every 15 seconds support a page watchdog (45-second staleness threshold, checked every 5 seconds). Backpressure closes the connection. Diagnostics record operation/outcome and counters, not definitions, arguments, results or credentials.
