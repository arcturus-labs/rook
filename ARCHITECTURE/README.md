# Architecture

## Structure

- [`service/api/environments/`](../service/api/environments/): activation, listing, and environment-detail endpoints.
- [`service/services/environment/`](../service/services/environment/): active environments and artifact coordination.
- [`service/services/artifact/`](../service/services/artifact/): saved artifacts and approvals.
- [`service/repositories/`](../service/repositories/): persistence access.
- [`service/datastore/`](../service/datastore/): SQLite setup and migrations.
- [`service/tests/`](../service/tests/): backend tests.
- [`observers/chrome/`](../observers/chrome/) and [`observers/mac/`](../observers/mac/): external observers.
- [`plugins/`](../plugins/): shared lifecycle guidance, Pi integration, and a shared Rook skill; other host directories are placeholders.
- [`client/`](../client/): Rook client.
- Layers: API adapters → business services → persistence repositories → shared SQLite data store.
- Active environments live in memory; saved artifacts live in durable storage.
- `ROOK_HOME` (default `~/.rook`): runtime storage containing `rook.sqlite`, `capabilities/`, `reminders/`, and `logs/`. Environment variables override root `.env`, then `config/settings.yml`, then defaults; see [configuration](environment-service.md#configuration). Default port is 7665. Expand `~` to the user's home directory when resolving the path.
- Observers feed environment information into the service. Agent plugins integrate Rook with host harnesses. The client displays environments and their content.

## Shared conventions

- [Vocabulary](../PRODUCT/vocabulary.md) — the shared terms used throughout these documents.
- [Platform](platform.md) — service mounting, logging, and other cross-cutting decisions.

## Components

- [Environment service](environment-service.md) — activation, server-owned expiry, active state, and environment artifacts.
- [Artifact service](artifact-service.md) — saved capabilities, reminders, metadata, and approval records.
- [External observers](external-observers.md) — Chrome and Mac observations feeding the environment API.
- [Agent plugins](agent-plugins.md) — host-specific integration and future hook-driven updates.
- [Rook client](rook-client.md) — environment and capability inspection, not chat.
