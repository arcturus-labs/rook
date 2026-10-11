# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Maintains active environments in memory and coordinates saved artifacts through the [artifact service](artifact-service.md).

**Boundary:** active presence, activation/expiry semantics, and composition of incoming + saved artifacts live here. Durable storage, versioning/comparison, approvals, and personal-content write-back live in the artifact service. Ambiguous cases get a matching note in both docs.

Local TypeScript service using Node.js, Fastify, HTTP, and JSON.

## Configuration

Node >=24; loopback `127.0.0.1` only. Defaults: `ROOK_HOME=~/.rook`, `ROOK_PORT=7665`, `LOG_LEVEL=info`. JSON bodies are limited to 1 MiB.

Precedence: actual environment > repository-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Resolve home from environment/`.env` first; expand leading `~`, normalize relative paths against the process working directory. YAML supports `ROOK_PORT`, `LOG_LEVEL`, `ENVIRONMENT_ACTIVATION_TTL_SECONDS`, and `ENVIRONMENT_GC_RUN_PERIOD_SECONDS`; no `ROOK_ROOT` alias. Port must be an integer 1–65535; log level one of fatal/error/warn/info/debug/trace/silent; timing settings must be positive whole seconds that fit the Node timer range (≤ 2147483, i.e. 2^31-1 ms). Malformed YAML, unknown YAML keys, invalid effective values, and invalid home syntax fail startup with generic config errors (not file contents). A missing `config/settings.yml` is created with all-commented defaults on configuration read; existing files are never rewritten.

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

[Scripts](../scripts/README.md) manage owned instances and isolated public seeds. Built browser assets are served at `/rook/client/`; no old API routes or compatibility redirects remain. Managed instances additionally expose `/rook/managed-instance` only to their private instance token, for startup/seed identity verification; it is not an environment API.

## API

| Method | Route |
| --- | --- |
| POST | `/rook/environments/activate` |
| GET | `/rook/environments?active=true&inactive=false` |
| GET | `/rook/environments/detail?environment_id=...` |

Responses include `x-request-id` for log correlation. Activation returns 204; invalid input 400; missing details 404. There is no deactivation route: it was deleted, not deprecated.


`activate(environment_id, capabilities?, reminders?, metadata?)`

| Argument | Meaning |
| --- | --- |
| `environment_id` | Required string; type-prefixed identity such as `mac:<identifier>` or `web:<URL>`. |
| `capabilities` | Optional structured representation of agent skills and llms.txt text supplied by the observer (`skill` with `files`, `llms_txt` with `text`); anything else is rejected as unsupported. |
| `reminders` | Optional long string of environment-specific instructions, similar to AGENTS.md. |
| `metadata` | Optional arbitrary environment information. |

No capability or reminder edit/write endpoint. Content supplied during activation is distinct from subsequent editing.

### List environments

`list_environments(active=true, inactive=false)`

- `active`: Boolean; include active environments. Defaults to `true`.
- `inactive`: Boolean; include saved environments not currently active. Defaults to `false`.
- With no arguments, return all active environments. Both flags true returns the union; both false returns `{}`.
- Return a dictionary keyed by environment ID, with each value describing that environment's capabilities. Capabilities carry their stored artifact `name` (skill directory name from `skillData`, or the fixed `llms.txt` name): `{type, name, path}` plus the SKILL.md `header` for agent skills. The detail response adds the full skill `files` or llms.txt `text` alongside `name` and `path`. The client routes name-based artifact pages from these names; the materialized directory is named after the same stored artifact name.

Agents and the Rook client use this endpoint directly.

### Get environment

`get_environment(environment_id)` returns any saved environment's full capabilities, reminders, and metadata, active or inactive. Capabilities carry their stored artifact `name` plus materialized `path` (skill `files` or llms.txt `text` included); reminders are an array of `{name, personal, text, path}`. The Rook client uses it for environment details; agents primarily read exposed capability and reminder files.

## Behavior

- Activation upserts supplied artifacts in SQLite and marks the environment active in memory. Omitted capabilities remain saved; updating skill A does not remove skill B.
- Omitted fields, empty capability arrays, and empty reminder strings leave saved artifacts unchanged. Nonempty reminders replace the observer reminder; supplied metadata replaces its object, including `{}`.
- Environment directories use reversible encoding of the environment ID, not lossy slugs or hash suffixes.
- Combine incoming capabilities, reminders, and metadata with their saved counterparts, preserving provenance and approval status.
- Expose capabilities and reminders under `ROOK_HOME/{capabilities|reminders}` for agent filesystem access.
- Materialized capability/reminder root directories use `0300` (owner write/traverse, no listing), enforced on new and existing roots at startup. Descendants retain `0700`; API-returned paths remain readable. Owner shell/Finder listings also fail. This is an accident barrier, not a same-user sandbox: the owner can change permissions. Disposable-home cleanup must restore owner read on these two roots before recursive removal; do not loosen them during normal operation. Symlinked roots are rejected before permission changes.
- Activation records `last_activation_requested_at` and `activation_session_count` on the environment row, atomically, only after persistence and materialization succeed. The counter increments only when the ID was absent from the in-memory active set; refreshes update the timestamp alone. Failed activations write no bookkeeping.
- Garbage collection runs every `ENVIRONMENT_GC_RUN_PERIOD_SECONDS`, looks up persisted timestamps for active IDs through the repository layer (no in-memory timestamp map, no per-environment timers, no lazy removal on reads), and removes IDs whose elapsed time strictly exceeds `ENVIRONMENT_ACTIVATION_TTL_SECONDS`. Removal clears presence only; saved environments, artifacts, and materialized files remain. Reactivation before a run refreshes the session; after removal it starts a new session.
- Restart retains database and files; the active set always starts empty. Persisted timestamps never restore presence.
- Schema v1 is rejected outright; no backfill or migration. Adopting this version requires explicitly resetting `rook.sqlite` (+ `-wal`/`-shm`): stop the service, delete those files, reload observers/seeds. Startup never deletes databases.
- SQLite is the source of truth; files are generated copies. Activation succeeds only after persistence and materialization succeed. Materialization failure retains saved data for retry and does not newly advertise an incomplete environment.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Persist only environments that have attached artifacts; activation-only visits with no artifacts are transient state, not durable records.
- Propagate edits to writable personal skills back to durable storage. (Storage owned by the artifact service; this service triggers, does not implement.)
- Add richer environment lookup, including search.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.
