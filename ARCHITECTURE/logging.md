# Logging

Backend implementation: [`service/logging.ts`](../service/logging.ts).

- Pino structured JSON with request IDs, operation/outcome fields, HTTP status/duration, and content-safe error serialization. Every HTTP response includes `x-request-id`.
- Rotating `ROOK_HOME/logs/service.log`: 10 MiB or daily rotation, five retained files by default. `LOG_LEVEL` defaults to `info`.
- Direct startup also logs to stdout. Managed startup keeps normal logs in rotating files and startup failures in `logs/launcher.log`.
- Request headers/bodies/URLs, capabilities, reminders, and metadata are excluded/redacted. Errors retain type, safe code, and stack frames, not raw messages that could echo private input.
- Successful activation/tool-call presence updates log sanitized environment IDs (paths retained, credentials/query/fragment stripped) and `session_start`/`refresh`. Presence has no GC/expiry event.
- Chrome worker: DevTools JSON lines with `component: rook.chrome`; discovery/injection/transport categories, not scripts, tool arguments/results, or credentials.
- Mac helper: bounded supervisor logs with fixed diagnostic categories; see [`observers/mac/README.md`](../observers/mac/README.md).
- Client: DevTools Console `rook.client`, operation/outcome/status/request ID. No payloads, request URLs, raw exception messages, or log upload. Repeated list failures are suppressed until recovery.
- Agent adapters use host diagnostics and generic configuration errors; no startup network probe.

Correlate an HTTP failure with `grep '<requestId>' ROOK_HOME/logs/service.log`. Never paste private payloads or credentials into diagnostics.
