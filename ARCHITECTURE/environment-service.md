# Environment service

Business logic in [`service/services/environment/`](../service/services/environment/); endpoints in [`service/api/environments/`](../service/api/environments/). Maintains active environments in memory and coordinates saved capabilities, reminders, and metadata through the [repository service](repository-service.md).

## API

`activate(environment_id, observer_source, capabilities?, reminders?, metadata?)`

| Argument | Meaning |
| --- | --- |
| `environment_id` | Required string; type-prefixed identity such as `mac:<identifier>` or `web:<URL>`. |
| `observer_source` | Required string identifying the reporting observer. |
| `capabilities` | Optional structured representation of agent skills, llms.txt, MCP server details, and other agent capabilities supplied by the observer. |
| `reminders` | Optional long string of environment-specific instructions, similar to AGENTS.md. |
| `metadata` | Optional arbitrary environment information. |

`deactivate(environment_id, observer_source)` takes only those two required strings.

### List environments

`list_environments(active=true, inactive=false)`

- `active`: Boolean; include active environments. Defaults to `true`.
- `inactive`: Boolean; include inactive environments. Defaults to `false`.
- With no arguments, return all active environments.
- Return a dictionary keyed by environment ID, with each value describing that environment's capabilities. For agent skills, include the skill-file headers. Detailed response schema belongs to implementation planning.

Agents and the Rook client use this endpoint directly.

## Behavior

- Activation updates the in-memory collection of environments, capabilities, reminders, and metadata.
- Combine incoming capabilities, reminders, and metadata with their saved counterparts, preserving provenance and approval status.
- Expose skills under `ROOK_HOME/skills/` for agent filesystem access. Edits to writable personal skills propagate to durable storage.
- Deactivation removes active presence, not saved capabilities, reminders, or metadata.
- Activation does not approve incoming capabilities or authorize their execution.

## Future behavior

- Add richer environment lookup, including search.

- Track timestamps and stale observations to determine which environments remain active.
- Receive environment state changes alongside activations and deactivations.
- Supply these updates to [agent plugins](agent-plugins.md) for user-message-like delivery through host hooks.
