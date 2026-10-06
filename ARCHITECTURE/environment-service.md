# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Maintains active environments in memory and coordinates saved capabilities, reminders, and metadata through the [repository service](repository-service.md).

Local TypeScript service using Node.js, Fastify, HTTP, and JSON.

## API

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
- Return a dictionary keyed by environment ID, with each value describing that environment's capabilities. For agent skills, include the skill-file headers. Detailed response schema belongs to implementation planning.

Agents and the Rook client use this endpoint directly.

### Get environment

`get_environment(environment_id)` returns any saved environment's full capabilities, reminders, and metadata, active or inactive. Capabilities include materialized paths; reminders are an array of `{name, personal, text, path}`. The Rook client uses it for environment details; agents primarily read exposed capability and reminder files.

## Behavior

- Activation upserts supplied artifacts in SQLite and marks the environment active in memory. Omitted capabilities remain saved; updating skill A does not remove skill B.
- Omitted fields, empty capability arrays, and empty reminder strings leave saved artifacts unchanged. Nonempty reminders replace the observer reminder; supplied metadata replaces its object, including `{}`.
- Environment directories use reversible encoding of the environment ID, not lossy slugs or hash suffixes.
- Combine incoming capabilities, reminders, and metadata with their saved counterparts, preserving provenance and approval status.
- Expose capabilities and reminders under `ROOK_HOME/{capabilities|reminders}` for agent filesystem access.
- Deactivation removes active presence without deleting exposed capability or reminder files.
- Restart retains database and files; the active set starts empty until observers reactivate environments.
- SQLite is the source of truth; files are generated copies. Activation succeeds only after persistence and materialization succeed. Materialization failure retains saved data for retry and does not newly advertise an incomplete environment.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Propagate edits to writable personal skills back to durable storage.
- Add richer environment lookup, including search.

- Track timestamps and stale observations to determine which environments remain active.
- Receive environment state changes alongside activations and deactivations.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.
