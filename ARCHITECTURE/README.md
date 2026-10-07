# Architecture

## Structure

- [`service/api/environments/`](../service/api/environments/): activation, deactivation, listing, and environment-detail endpoints.
- [`service/services/environment/`](../service/services/environment/): active environments and capability coordination.
- [`service/services/repository/`](../service/services/repository/): saved capabilities, reminders, metadata, and approvals.
- [`service/repositories/`](../service/repositories/): persistence access.
- [`service/datastore/`](../service/datastore/): SQLite setup and migrations.
- [`service/tests/`](../service/tests/): backend tests.
- [`observers/chrome/`](../observers/chrome/) and [`observers/mac/`](../observers/mac/): external observers.
- [`plugins/`](../plugins/): `claude-code/`, `claude-cowork/`, and `codex/` host plugins.
- [`client/`](../client/): Rook client.
- Layers: API adapters → business services → persistence repositories → shared SQLite data store.
- Active environments live in memory; saved capabilities, reminders, and metadata live in repository storage.
- `ROOK_HOME` (default `~/.rook`): runtime storage containing `rook.sqlite`, `capabilities/`, `reminders/`, and `logs/`. Environment variables override root `.env`, then `config/settings.yml`, then defaults; see [configuration](environment-service.md#configuration). Default port is 7665. Expand `~` to the user's home directory when resolving the path.
- Observers feed environment information into the service. Agent plugins integrate Rook with host harnesses. The client displays environments and their content.

## Shared conventions

- [Platform](platform.md) — service mounting, logging, and other cross-cutting decisions.

## Components

- [Environment service](environment-service.md) — activation, deactivation, active state, and environment content.
- [Repository service](repository-service.md) — saved capabilities, reminders, metadata, and approval records. Planned rename to artifact service.
- [External observers](external-observers.md) — Chrome and Mac observations feeding the environment API.
- [Agent plugins](agent-plugins.md) — host-specific integration and future hook-driven updates.
- [Rook client](rook-client.md) — environment and capability inspection, not chat.
