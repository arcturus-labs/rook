# Platform

Top-level grab bag for cross-cutting decisions that do not belong to any single component.

## Service mounting

- Every Rook service mounts under `http://127.0.0.1:7665/rook`. New endpoints take the form `http://127.0.0.1:7665/rook/<area>`; never `http://127.0.0.1:7665/<area>`.
- Rationale: the base service stays pluggable so related ecosystem plugins can own sibling top-level addresses (e.g. `http://127.0.0.1:7665/foo`).
- The `/rook` API prefix already satisfies this; no action required now.

## Logging

Logging conventions live here, not in component docs. Component docs link back rather than restating.

- Backend: Fastify/Pino structured JSON, rotating files under `ROOK_HOME/logs/`. Consistent fields for time, level, component, operation, request ID, and outcome; request status/duration and error stacks where relevant. Cover startup/shutdown, API requests, activation/expiry, persistence, and file materialization. Configurable verbosity; bound retention; document locations and filtering commands alongside run instructions.
- Observers, plugins, and the Rook client use their platform's standard logging facilities. Preserve request IDs across API calls where available. Document how to inspect diagnostics per component.
- Browser client: DevTools Console `rook.client` component, operation, outcome, HTTP status and `x-request-id` when available. API/rendering errors omit raw exception messages, response bodies, and request URLs. List polling logs initial failure and recovery only. No log-upload service. Correlate with `grep '<requestId>' ROOK_HOME/logs/service.log`.
- Managed startup sends normal service logs only to rotating Pino files; `logs/launcher.log` captures startup failures. Direct `main.ts`/`npm start` also emits on stdout.
- Privacy: never log request bodies, capability/reminder contents, arbitrary metadata, credentials, or sensitive URL query values. Exception: complete normalized environment IDs (paths retained; credentials/query/fragment stripped by diagnostic sanitization) are logged on activation (`presence: session_start | refresh`) and GC expiry so bursts are diagnosable per environment. Keep failure context useful without dumping private payloads.
