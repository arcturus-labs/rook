# Environment service

[`Environments`](../service/services/environment/index.ts) coordinates static artifact storage/materialization, activation bookkeeping, injection-store responses, and live WebMCP composition. Routes: [`service/api/environments/`](../service/api/environments/). Assembly: [`service/app.ts`](../service/app.ts).

## Configuration

[`service/config.ts`](../service/config.ts) resolves actual environment > repository-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Home comes from environment/`.env` (default `~/.rook`); leading `~` expands, relative homes resolve against process cwd. Configuration reads create a missing commented settings file without rewriting an existing one.

| Setting | Default / validation |
| --- | --- |
| `ROOK_PORT` | 7665; integer 1–65535; listener is `127.0.0.1` only |
| `LOG_LEVEL` | `info`; Pino level or `silent` |
| `ENVIRONMENT_ACTIVATION_TTL_SECONDS` | 1800; positive whole seconds ≤2147483 |
| `ARTIFACT_STORES` | checkout `demo-artifact-store` plus `ROOK_HOME/artifact-store`; supplied list replaces defaults |
| `OBSERVER_REACTIVATE_PERIOD_SECONDS` | Mac-only shared setting, default 60, positive whole seconds ≤2147483; validated by observer configuration, not service startup |

YAML accepts the settings above, not `ROOK_HOME`. Unknown YAML keys, malformed YAML, and invalid effective values fail configuration. Store lists are YAML arrays or comma-separated environment/`.env` strings; entries must be absolute paths, `~/` paths, or `file://` URLs. Chrome keeps port/period in extension storage.

## Environment API

JSON body limit: 1 MiB. Unknown/repeated query fields and invalid inputs return 400; unknown environment detail returns 404. Responses carry `x-request-id`.

| Method | Route | Result |
| --- | --- | --- |
| POST / PUT | `/rook/environments/activate` | `{injections: [...]}` |
| GET | `/rook/environments` | array of recent environment summaries |
| GET | `/rook/environments/detail?environment_id=...` | full known-environment detail |

**Activation:** `{environment_id, capabilities?, reminders?, metadata?}`. Identity must be nonblank, control-free, and fit its encoded filesystem segment. Static capability types: `skill` (file map), `llms_txt`/`agents_md` (text), `applescript` (application name and source facts). WebMCP is not accepted here. See [validation](../service/services/environment/validation.ts) and [artifact handlers](../service/services/artifact/handlers/) for exact shapes/bounds.

Both methods retain omitted artifacts and replace matching public artifacts; empty capability arrays/reminder strings leave saved content unchanged. Metadata replaces its object, including `{}`. Personal rows remain separate. Validation and artifact upserts precede materialization; activation bookkeeping follows successful materialization. A materialization failure can leave saved artifacts for retry but does not record new presence. SQLite and filesystem updates are not atomic together.

Activation returns matching [injection-store packages](artifact-service.md#injection-stores) for that exact identity; observers that do not inject ignore them. No deactivation or artifact-edit endpoint.

**Listing:** optional `active_within_seconds` (positive integer; default configured TTL) and `has_artifacts` (`true`/`false`, default false). Includes timestamps at or after the window boundary, newest first, ties by ID. Never-activated rows are excluded. `has_artifacts=true` requires a capability; reminders/metadata alone do not qualify.

Summaries contain `{environment_id, last_activated_at, capabilities}`. Capability entries have `{type, name, path}` and generated/ordinary skill headers. Detail adds raw skill `files`, text, WebMCP `tools`, or AppleScript source facts, plus reminders `{name, personal, text, path}` and metadata. Detail timestamps can be null for identities known only through a live registration. Inactive known environments remain readable; unknown IDs return 404.

## Presence and storage

Presence is a query over SQLite `last_activated_at`, not an in-memory active set. No GC, timers, or deactivation remove inactive rows. Restart retains static artifacts and recent timestamps. `activation_session_count` increments when the prior timestamp is null or strictly older than the configured TTL; otherwise activation continues the session. The count is stored, not exposed by list/detail.

Static files are projections of [saved artifacts](artifact-service.md#materialization). Live WebMCP is merged into list/detail from the gateway, never read from persisted artifact rows. Reads do not refresh presence. Successful WebMCP execution updates activity/session bookkeeping; failures, registrations, diffs, and heartbeats do not.

## Native capability rendering

- `agents_md`: materializes unchanged as `agents.md`.
- `applescript`: persists paths, components, suites, and includes; generates only `applescript/SKILL.md`, pointing to original dictionaries. An authored same-name skill collision rejects activation. Empty sources hide the capability and remove its generated tree.
- AppleScript detail reads `.sdef` text at request time, omitting unavailable, symlinked, oversized, or invalid UTF-8 files. Generated skill text and dictionary copies are not stored in the API's saved facts. See [`applescript.ts`](../service/services/artifact/applescript.ts).

## Live WebMCP gateway

[`WebMcpGateway`](../service/services/webmcp/gateway.ts) owns one in-memory session per environment: credential, SSE sink, revision, catalog, and pending calls. Definitions are never persisted to SQLite. Nonempty catalogs generate a disposable `webmcp/SKILL.md`; release/disconnect/final removal clears it.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/rook/webmcp/register` | replace owner; issue `document_token` |
| POST | `/rook/webmcp/release` | release credential-matched owner |
| GET | `/rook/webmcp/events` | credential-protected SSE dispatch |
| PUT | `/rook/webmcp/tools` | `{environment_id, document_token, revision, added, updated, removed}` |
| POST | `/rook/webmcp/result` | correlate call ID and credential with a pending result |
| POST | `/rook/webmcp/call-tool` | agent invocation: `{environment_id, tool_name, registration_id, args}` |

Fresh sessions start empty at revision zero; diffs must be consecutive from one. Duplicate/stale revisions are refused; gaps release the session. Definitions retain serializable descriptive fields and opaque registration IDs, not callbacks/browser objects. Limits include 256 tools, 1 MiB catalog JSON, and schema structural validation without compiling arguments or resolving external references. See [route validation](../service/api/webmcp/index.ts) and [handler](../service/services/artifact/handlers/webmcp.ts).

Calls require a connected owner and exact registration handle; `args` is an object, default `{}`. Dispatch carries revision/deadline fencing. Up to 256 owner sessions and 128 pending calls; unconnected registrations expire after 60 seconds, calls after 30 seconds. SSE heartbeats run every 15 seconds. Owner replacement/disconnect/shutdown settles pending calls; no queue or automatic replay.

Success is HTTP 200 `{isError:false, content:...}`; native string results are best-effort JSON-decoded. Tool/transport failures use `{isError:true, content:{code,message,httpStatus,retryable,...}}`: unavailable page 503, stale/missing tool 404, timeout 504, busy 429, navigation 409, disconnect 503, invalid arguments 422, tool failure 500 or a recognized site error status. Malformed requests use ordinary HTTP validation errors. Timeout/disconnect does not establish rollback.

WebMCP routes enforce loopback Host. Agent invocation rejects browser-origin requests; registration/release additionally allow Chrome extension origins. Token-protected events/diffs/results have CORS support. Credentials stay out of DOM/window bridge messages and logs; SSE carries its token in the URL. Same-user local processes/extensions are trusted; this is not approval enforcement. See [observer transport](external-observers.md#live-webmcp) and [logging](logging.md).
