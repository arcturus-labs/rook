# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Maintains active environments in memory and coordinates saved artifacts through the [artifact service](artifact-service.md).

**Boundary:** active presence, activation/deactivation semantics, and composition of incoming + saved artifacts live here. Durable storage, versioning/comparison, approvals, and personal-content write-back live in the artifact service. Ambiguous cases get a matching note in both docs.

Local TypeScript service using Node.js, Fastify, HTTP, and JSON.

## Configuration

Node >=24; loopback `127.0.0.1` only. Defaults: `ROOK_HOME=~/.rook`, `ROOK_PORT=7665`, `LOG_LEVEL=info`. JSON bodies are limited to 1 MiB.

Precedence: actual environment > repository-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Resolve home from environment/`.env` first; expand leading `~`, normalize relative paths against the process working directory. YAML supports only `ROOK_PORT` and `LOG_LEVEL`; no `ROOK_ROOT` alias. Port must be an integer 1–65535; log level one of fatal/error/warn/info/debug/trace/silent. Malformed YAML, unknown YAML keys, invalid effective values, and invalid home syntax fail startup with generic config errors (not file contents).

```yaml
ROOK_PORT: 17665
LOG_LEVEL: info
```

[Scripts](../scripts/README.md) manage owned instances and isolated public seeds. Built browser assets are served at `/rook/client/`; no old API routes or compatibility redirects remain. Managed instances additionally expose `/rook/managed-instance` only to their private instance token, for startup/seed identity verification; it is not an environment API.

## API

| Method | Route |
| --- | --- |
| POST | `/rook/environments/activate` |
| POST | `/rook/environments/deactivate` |
| GET | `/rook/environments?active=true&inactive=false` |
| GET | `/rook/environments/detail?environment_id=...` |

Responses include `x-request-id` for log correlation. Activation/deactivation return 204; invalid input 400; missing details 404.


`activate(environment_id, capabilities?, reminders?, metadata?)`

| Argument | Meaning |
| --- | --- |
| `environment_id` | Required string; type-prefixed identity such as `mac:<identifier>` or `web:<URL>`. |
| `capabilities` | Optional structured representation of agent skills, llms.txt, MCP server details, and other agent capabilities supplied by the observer. |
| `reminders` | Optional long string of environment-specific instructions, similar to AGENTS.md. |
| `metadata` | Optional arbitrary environment information. |

`deactivate(environment_id)` removes the environment from the active list.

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
- Deactivation removes active presence without deleting exposed capability or reminder files.
- Restart retains database and files; the active set starts empty until observers reactivate environments.
- SQLite is the source of truth; files are generated copies. Activation succeeds only after persistence and materialization succeed. Materialization failure retains saved data for retry and does not newly advertise an incomplete environment.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Persist only environments that have attached artifacts; activation-only visits with no artifacts are transient state, not durable records.
- Propagate edits to writable personal skills back to durable storage. (Storage owned by the artifact service; this service triggers, does not implement.)
- Add richer environment lookup, including search.

- Track timestamps and stale observations to determine which environments remain active.
- Receive environment state changes alongside activations and deactivations.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.
