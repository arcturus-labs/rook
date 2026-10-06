# Logging

Use standard platform logging from the start; no custom logging framework.

## Backend

- Fastify/Pino structured JSON logs, including rotating files under `ROOK_HOME/logs/`.
- Consistent fields for time, level, component, operation, request ID, and outcome; request status/duration and error stacks where relevant.
- Cover startup/shutdown, API requests, activation/deactivation, persistence, and file materialization.
- Configurable verbosity. Structured fields support filtering by request, component, operation, severity, and time.
- Bound file retention and document log locations and filtering commands alongside run instructions.

## Other components

Observers, plugins, and the Rook client use their platform's standard logging facilities. Preserve request IDs across API calls where available. Document how to inspect diagnostics for each component.

## Browser client

DevTools Console: `rook.client` component, operation (startup/list/detail/render), outcome, HTTP status and `x-request-id` when available. API and rendering errors omit raw exception messages, response bodies and request URLs. List polling logs initial failure and recovery only; native browser network errors may repeat. No log-upload service. Correlate a request with `grep '<requestId>' ROOK_HOME/logs/service.log`.

Managed startup sends normal service logs only to rotating Pino files; `logs/launcher.log` captures startup failures. Direct `main.ts`/`npm start` also emits service logs on stdout.

## Privacy

Do not log request bodies, capability/reminder contents, arbitrary metadata, credentials, or sensitive URL query values. Keep failure context useful without dumping private payloads.
