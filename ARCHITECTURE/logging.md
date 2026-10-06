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

## Privacy

Do not log request bodies, capability/reminder contents, arbitrary metadata, credentials, or sensitive URL query values. Keep failure context useful without dumping private payloads.
