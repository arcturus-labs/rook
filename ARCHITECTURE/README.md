# Architecture

## Structure

- `service/`: environment service and repository service.
- Layers: API adapters → business services → persistence repositories → shared SQLite data store.
- Active environments live in memory; durable environment content lives in repository storage.
- `var/`: skill files accessible to agents.
- Observers feed environment information into the service. Agent plugins integrate Rook with host harnesses. The client displays environments and their content.

## Components

- [Environment service](environment-service.md) — activation, deactivation, active state, and environment content.
- [Repository service](repository-service.md) — historical environments, personal content, capability versions, and approvals.
- [External observers](external-observers.md) — Chrome and Mac observations feeding the environment API.
- [Agent plugins](agent-plugins.md) — host-specific integration and future hook-driven updates.
- [Rook client](rook-client.md) — environment and capability inspection, not chat.
