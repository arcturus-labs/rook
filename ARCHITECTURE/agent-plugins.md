# Agent plugins

Host-specific integrations in [`plugins/`](../plugins/): [Claude Code](../plugins/claude-code/), [Claude Cowork](../plugins/claude-cowork/), [Codex](../plugins/codex/), and other agents.

## Responsibilities

- Make Rook easy to set up and use within each host.
- Include instructions for using Rook, starting with the [environment service's list environments endpoint](environment-service.md#list-environments).
- Explain how to list environments and interpret the returned capability information.
- Adapt to host extension points without duplicating environment-service responsibilities.

## Future behavior

Expand usage instructions as Rook gains more functionality.

### Hooks

Present environment activations, deactivations, and state changes as user-message-like context through host hooks. The [environment service](environment-service.md) owns environment information; plugins handle host-specific delivery.

Hook-driven behavior depends on host support and user authorization. Environment-supplied context is not itself a user instruction or permission.
