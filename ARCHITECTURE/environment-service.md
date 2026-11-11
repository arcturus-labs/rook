# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Derives active presence from persisted activation times and coordinates saved artifacts through the [artifact service](artifact-service.md).

**Boundary:** active presence, activation/window semantics, and composition of incoming + saved artifacts live here. Durable storage, versioning/comparison, approvals, and personal-content write-back live in the artifact service. Ambiguous cases get a matching note in both docs.

Local TypeScript service using Node.js, Fastify, HTTP, and JSON.

## Configuration

Node >=24; loopback `127.0.0.1` only. Defaults: `ROOK_HOME=~/.rook`, `ROOK_PORT=7665`, `LOG_LEVEL=info`. JSON bodies are limited to 1 MiB.

Precedence: actual environment > repository-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Resolve home from environment/`.env` first; expand leading `~`, normalize relative paths against the process working directory. YAML supports `ROOK_PORT`, `LOG_LEVEL`, `ENVIRONMENT_ACTIVATION_TTL_SECONDS`, `ARTIFACT_STORES` (below), and the Mac-observer-only `OBSERVER_REACTIVATE_PERIOD_SECONDS`; no `ROOK_ROOT` alias. Port must be an integer 1–65535; log level one of fatal/error/warn/info/debug/trace/silent; timing settings must be positive whole seconds that fit the Node timer range (≤ 2147483, i.e. 2^31-1 ms). Malformed YAML, unknown YAML keys, invalid effective values, and invalid home syntax fail startup with generic config errors (not file contents). A missing `config/settings.yml` is created with all-commented defaults on configuration read; existing files are never rewritten.

```yaml
ROOK_PORT: 17665
LOG_LEVEL: info
# Default activity window: an environment is active while its latest successful
# activation is no older than this. Nothing is deleted when it falls outside.
ENVIRONMENT_ACTIVATION_TTL_SECONDS: 1800
# Artifact-store directories (see the artifact service). A list replaces the defaults:
# the checkout's demo-artifact-store and ROOK_HOME/artifact-store.
ARTIFACT_STORES:
  - /path/to/demo-artifact-store
  - ~/.rook/artifact-store
```

`ARTIFACT_STORES` is a YAML list in `settings.yml` and a comma-separated string in the environment or `.env`. Entries are absolute paths, `~/` paths or `file://` URLs; relative paths and every other scheme (remote stores are future work) fail startup with `Invalid ARTIFACT_STORES`. Absent, the default is this checkout's `demo-artifact-store` plus `ROOK_HOME/artifact-store`; a supplied list replaces it rather than extending it. The commented `settings.yml` template documents the defaults.

The Mac observer resolves the same sources and accepts `OBSERVER_REACTIVATE_PERIOD_SECONDS` (default 60, positive whole seconds ≤ 2147483, no Chrome alarm minimum). Only observer startup validates this effective value; an invalid observer-only value does not prevent service startup. Other unknown YAML keys remain errors. Chrome continues to use extension storage for its observer period.

[Scripts](../scripts/README.md) manage owned instances and isolated public seeds. Built browser assets are served at `/rook/client/`; no old API routes or compatibility redirects remain. Managed instances additionally expose `/rook/managed-instance` only to their private instance token, for startup/seed identity verification; it is not an environment API.

## API

| Method | Route |
| --- | --- |
| POST / PUT | `/rook/environments/activate` |
| GET | `/rook/environments?active_within_seconds=1800&has_artifacts=false` |
| GET | `/rook/environments/detail?environment_id=...` |

Responses include `x-request-id` for log correlation. Activation returns 200 with `{"injections": [...]}`; invalid input 400; missing details 404. There is no deactivation route: it was deleted, not deprecated.


`activate(environment_id, capabilities?, reminders?, metadata?)`

| Argument | Meaning |
| --- | --- |
| `environment_id` | Required string; type-prefixed identity such as `mac:<identifier>` or `web:<URL>`. |
| `capabilities` | Optional structured capabilities: `skill` with `files`, `llms_txt` with `text`, `agents_md` with `text`, one `webmcp` bundle with `tools`, or one `applescript` index with `application_name` and `sources`. Other types are rejected. |
| `reminders` | Optional long string of environment-specific instructions, similar to AGENTS.md. |
| `metadata` | Optional arbitrary environment information. |

**Response.** Always `200` with `{"injections": [...]}`: the artifact-store packages bound to this activation's `environment_id` (empty when none matched; matching never considers ancestors, patterns say where). Each injection is `{name, store, type, hash, script}` with the package's script text and its SHA-256, read from the stores on every activation. Observers that do not inject (the Mac observer) ignore the body. See [artifact stores](artifact-service.md#artifact-stores).

No capability or reminder edit/write endpoint. Content supplied during activation is distinct from subsequent editing.

### List environments

`list_environments(active_within_seconds=ENVIRONMENT_ACTIVATION_TTL_SECONDS, has_artifacts=false)`

- `active_within_seconds`: positive whole seconds, defaulting to `ENVIRONMENT_ACTIVATION_TTL_SECONDS`. An environment is included while `last_activated_at >= now - active_within_seconds`; elapsed time equal to the window is still active, strictly greater is not. The upper bound keeps milliseconds inside safe-integer arithmetic (9007199254740), so a very large window lists everything ever activated.
- `has_artifacts`: Boolean, defaulting to `false`, which applies no filter. `true` returns only environments listing at least one capability; metadata, reminders and an empty WebMCP bundle do not count. One predicate defines this, so reminders can join it later.
- Unknown parameters, repeated parameters and invalid values return 400 `INVALID_INPUT`. `active` and `inactive` were deleted, not deprecated.
- Return an array of `{environment_id, last_activated_at, capabilities}`, ordered most recently activated first (ties by environment ID). `last_activated_at` is epoch milliseconds. Rows that were never activated, such as those created by a WebMCP definition sync, are never listed. Capabilities carry their stored artifact `name`: `{type, name, path}` plus the SKILL.md `header` for skills and generated WebMCP skills. Names are skill frontmatter names, `llms.txt`, or `webmcp`. WebMCP paths point to the generated `webmcp` skill directory, not individual tools. The detail response adds ordinary skill `files`, llms.txt `text`, or raw WebMCP `tools`; generated WebMCP text is not duplicated in detail. The client renders bundle headers and raw tool definitions.

Agents and the Rook client use this endpoint directly, both with the defaults.

### Get environment

`get_environment(environment_id)` returns any saved environment's full capabilities, reminders, and metadata, inside the window or long outside it, plus `last_activated_at` (null until the first activation). An environment saved without artifacts returns empty capabilities/reminders and `{}` metadata rather than 404. Capabilities carry their stored artifact `name` plus materialized `path` (skill `files`, llms.txt or agents.md `text`, raw WebMCP `tools`, or raw AppleScript `sources` with `.sdef` `contents` included); reminders are an array of `{name, personal, text, path}`. The Rook client uses it for environment details; agents primarily read exposed capability and reminder files.

### Native capabilities: `agents_md` and `applescript`

- `agents_md`: exact well-formed Unicode text, at most 256 KiB UTF-8, no NUL; materialized unchanged as `agents.md`. List entries carry `{type, name: "agents.md", path}`; detail adds `text`.
- `applescript`: raw `{application_name, sources}` where each source has absolute `path`, `relative_path`, `component`, `suites` (`name`, optional `description`) and `includes`; at most 100 sources and 512 KiB serialized. SQLite stores only these facts. Materialization renders a deterministic `applescript/SKILL.md` (`name: applescript`) listing source paths and declared suites, directing the agent to the `.sdef` files and carrying a short foreground-focus primer; no dictionary copies, commands or classes. Only `SKILL.md` exists in the tree. List entries carry the generated `header`; detail returns the raw sources, each with the raw `.sdef` text as `contents`, read at request time and never stored. A source's `contents` is omitted when the file is missing, a symlink, not a regular file, over 4 MiB, not strict UTF-8, or past an 8 MiB response budget. Detail never returns generated skill text. An empty `sources` list hides the capability and removes the tree. Paths are historical pointers and untrusted reference data.
- A generated `applescript` that would collide with an authored skill of that name (including a retained one) rejects the whole request before persistence.
- The schema v5 artifacts type CHECK admits both native types; older binaries cannot open it. The SPA host serves client direct routes `environments/<id>/agents.md` and `/applescript`.

### WebMCP bundle validation and materialization

Supply `{ "type": "webmcp", "tools": [...] }` as one capability. Each tool has a nonempty exact `name` and string `description`; `inputSchema` is optional. Boolean schemas are supported. Complete definitions, including serializable descriptive fields such as annotations and outputSchema, are retained. Execute callbacks and window handles are not accepted (`execute` and `window` fields are rejected).

The HTTP body limit is 1 MiB. A resulting WebMCP bundle (including after PUT merge) is limited to 256 tools and 1 MiB serialized JSON; tool names are at most 1024 UTF-8 bytes and JSON nesting at most 64 levels. Duplicate tool names/bundles, malformed JSON, non-JSON values, ill-formed Unicode and invalid schemas are rejected before committing any supplied artifact. Schemas receive structural metaschema validation: default draft 2020-12, or explicit draft-07, 2019-09 or 2020-12 dialects. Unknown dialects are rejected. Rook does not compile site schemas, validate argument instances, resolve references or fetch remote schemas during activation.

SQLite stores the raw bundle only. Materialization renders a deterministic single `SKILL.md` file — the complete JSON definitions and input schemas are inlined, with tool-named sections and `environment_id`/`tool_name`/`args`-ordered invocation templates using the resolved service port. Activation (including omitted-artifact reactivation) regenerates from saved definitions; reads do not rewrite files or refresh presence. After a port change, saved files use the old port until the next activation regenerates them. The generated invocation route `/rook/webmcp/call-tool` dispatches to the live owner document as described below.

## Behavior

- POST and PUT activation upsert supplied public artifacts by `(type, name, personal)` and record the activation time that makes the environment active. Omitted artifacts remain saved; updating skill A does not remove skill B. Both methods replace matching ordinary artifacts completely (including metadata objects, not field-level merge). POST replaces a supplied WebMCP bundle completely; PUT merges its tools by exact name, replacing the entire matching definition and retaining omitted tools. POST of `tools: []` clears that bundle; PUT of `tools: []` adds nothing. Neither method deletes unrelated artifacts or overwrites personal content. Read/merge/write runs under one SQLite write transaction; failed validation rolls back all supplied changes.
- Omitted fields, empty capability arrays, and empty reminder strings leave saved artifacts unchanged. Nonempty reminders replace the observer reminder; supplied metadata replaces its object, including `{}`.
- Environment directories use reversible encoding of the environment ID, not lossy slugs or hash suffixes. Ordinary capability paths remain unchanged. The generated WebMCP skill occupies the `webmcp` skill directory (`capabilities/<encoded-id>/webmcp/` or `<encoded-id>/personal/webmcp/`); the accepted small chance of colliding with an ordinary skill also named `webmcp` is documented, not guarded. The generated tree contains only `SKILL.md`; replaced trees remove every old generated file. Symlink checks and path limits also apply to generated files. This is per-artifact replacement, not a transaction across SQLite and every filesystem artifact.
- Combine incoming capabilities, reminders, and metadata with their saved counterparts, preserving provenance and approval status.
- Expose capabilities and reminders under `ROOK_HOME/{capabilities|reminders}` for agent filesystem access.
- Materialized capability/reminder root directories use `0300` (owner write/traverse, no listing), enforced on new and existing roots at startup. Descendants retain `0700`; API-returned paths remain readable. Owner shell/Finder listings also fail. This is an accident barrier, not a same-user sandbox: the owner can change permissions. Disposable-home cleanup must restore owner read on these two roots before recursive removal; do not loosen them during normal operation. Symlinked roots are rejected before permission changes.
- Activation creates the environment row if needed and records `last_activated_at` and `activation_session_count` on it, in one transaction, only after persistence and materialization succeed. The counter increments when the previous timestamp is NULL or strictly older than `ENVIRONMENT_ACTIVATION_TTL_SECONDS`; otherwise the same session continues and only the timestamp moves. Failed activations write no bookkeeping, so a failure never advertises presence. Activation-only visits with no artifacts are tracked like any other environment.
- There is no in-memory active set, no garbage collector, no per-environment timer and no lazy expiry: presence is a query over persisted timestamps, so nothing has to be removed. An environment outside the window keeps its saved records, materialized files, detail response and usable capabilities.
- Restart retains database and files, so presence is restored for everything still inside the window. Reactivation inside the window continues the session; outside it starts a new one.
- New databases use schema v5: `environments(environment_id, last_activated_at, activation_session_count)` with an index on `last_activated_at` for the listing query, plus the artifacts table. There is no migration code. Any other `user_version`, including earlier Rook schemas, fails startup with the reset procedure: stop Rook, back up then remove `rook.sqlite` (+ `-wal`/`-shm`), and reload observers/seeds. Startup never deletes database files.
- SQLite is the source of truth; files are generated copies. Activation succeeds only after persistence and materialization succeed. Materialization failure retains saved data for retry and does not newly advertise an incomplete environment.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Propagate edits to writable personal skills back to durable storage. (Storage owned by the artifact service; this service triggers, does not implement.)
- Add richer environment lookup, including search.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.

## WebMCP transport

- Agent `POST /rook/webmcp/call-tool` takes `{environment_id, tool_name, args}` (`args` defaults to `{}`). HTTP 200 with `"isError": false` means the tool ran; failures use HTTP statuses with a structured `{isError, code, message, httpStatus, retryable}` body. Rook itself reports `page_unavailable` (503), `tool_unavailable` (404), `timeout` (504), `busy` (429), `navigation`/`disconnect` (409/503); a tool that actually ran and returned an error is page-originated (500, or the site's own code when recognized). Native string results are best-effort JSON-decoded, so an unrecognized shape still counts as success. Malformed protocol requests return 400. Availability, missing tool, invalid input, tool exception, navigation, timeout and disconnect are all reachable error categories across the two sources.
- Observer `POST /rook/webmcp/register` replaces an environment's owner registration and issues a random bearer credential. Registrations expire after 60 seconds unless connected. `POST /rook/webmcp/release` requires the current credential. Registration and invocation are not arbitrary-origin browser APIs: browser origins are rejected (extension origins are allowed only for observer registration/release), and Host must be loopback `127.0.0.1` to prevent DNS rebinding. Same-user local processes and installed extensions remain trusted; this is not an approval system.
- The extension worker holds `GET /rook/webmcp/events?environment_id=...&document_token=...` through streaming fetch and forwards events over a validated document-bound runtime Port. All Rook loopback traffic originates in the extension, not the site document; no website local-access grant is required. The token-protected SSE, result and snapshot routes retain their existing CORS contract. The SSE credential remains in the network URL; Rook excludes request URLs/bodies/headers from logs and never publishes it in page DOM/window messages.
- Each call gets a unique ID bound to the current connection. `POST /rook/webmcp/result` requires that ID and credential; forged, duplicate, late and superseded results return 409. The owner document executes the tool and relays the structured success or error outcome through the extension worker, which validates ownership before submitting it; the service contract is identical whichever local client posts it. There are at most 256 registrations and 128 pending calls, with a 30-second call deadline. Ownership replacement, disconnect and pre-shutdown cleanup settle pending calls; calls are never queued or replayed. A result does not imply rollback after a timeout/disconnect.
- Complete raw snapshots use credential-checked `PUT /rook/webmcp/tools`, replacing the bundle through the shared artifact handler without changing presence. This is snapshot maintenance, distinct from the tool-name merge semantics of `PUT /rook/environments/activate`.
- Capability use is never gated on presence: a saved environment's tools are callable and its detail readable however long ago it was activated. Only successful execution refreshes lifecycle bookkeeping/session counts, which restores presence for an environment outside the window. Errors, heartbeats, reconnects and definition snapshots never refresh presence. Service restart restores saved artifacts and in-window presence, but no transport registrations.
- SSE heartbeats every 15 seconds support worker and page watchdogs (45-second staleness threshold, checked every 5 seconds). Document Port pings every five seconds reset the MV3 idle timer; worker termination/Port loss aborts SSE and forces fresh registration. Backpressure closes the connection. Diagnostics record operation/outcome and counters, not definitions, arguments, results or credentials.
