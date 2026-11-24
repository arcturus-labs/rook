# Platform

## Runtime and hosting

- Node >=24; TypeScript service using Fastify and Node's `node:sqlite`.
- [`service/main.ts`](../service/main.ts) resolves configuration, binds HTTP to `127.0.0.1`, and closes on SIGINT/SIGTERM. Default port: 7665.
- APIs mount under `/rook/`; built React assets and SPA routes under `/rook/client/`. Missing assets/API routes return 404 rather than the SPA.
- Managed startup adds token-protected `/rook/managed-instance` for owned-process verification.
- `ROOK_HOME` (default `~/.rook`) holds `config/settings.yml`, `rook.sqlite` (+ WAL/SHM), generated `capabilities/` and `reminders/`, `artifact-store/`, and `logs/`.
- Configuration is shared by the service, scripts, Mac observer launcher, and agent plugins; Chrome settings live in extension storage. See [configuration](environment-service.md#configuration).

[`scripts/`](../scripts/README.md) indexes lifecycle, seed, and QA commands. Managed commands verify selected instance ownership; development/QA must use an isolated home and nonproduction port. Startup itself does not enforce worktree isolation.

See [logging](logging.md) for diagnostics and privacy rules.
