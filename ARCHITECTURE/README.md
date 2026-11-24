# Architecture

Rook is a local TypeScript/Fastify service, Chrome extension, Swift Mac observer, React client, and host-specific agent plugins.

## Components

- [Environment service](environment-service.md): activation, persisted activity timestamps, list/detail composition, and live WebMCP gateway.
- [Artifact service](artifact-service.md): static artifact persistence, rendering handlers, and filesystem injection stores.
- [External observers](external-observers.md): Chrome page discovery/routing and Mac foreground-app discovery.
- [Agent plugins](agent-plugins.md): shared on-demand skill, service URL, and recovery guidance for five hosts.
- [Rook client](rook-client.md): read-only browser and Chrome side-panel inspection.
- [Platform](platform.md): runtime layout and service hosting.
- [Logging](logging.md): diagnostics and privacy boundaries.

## Data flow

API adapters (`service/api/`) → business services (`service/services/`) → repositories (`service/repositories/`) → SQLite (`service/datastore/`). [`service/app.ts`](../service/app.ts) assembles the components.

SQLite holds environment identities, activity timestamps/session counts, and static artifacts. The WebMCP gateway owns an ephemeral in-memory catalog and pending calls. Agent-readable files are generated projections; injection stores remain filesystem sources of truth.

See [product vocabulary](../PRODUCT/vocabulary.md) for shared terms and [setup](../docs/rook-setup.md) for installation and verification.
