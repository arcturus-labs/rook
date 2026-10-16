# Client handoff — Mac capabilities

Branch `mac-capabilities-client`; consumes `service-handoff.md` contract. Writes: `client/` only.

- `agents_md`: chip `agents.md · N`; environment row routes to `/environments/:id/agents.md`; page shows returned path and exact text as plaintext (CRLF/HTML preserved, never HTML).
- `applescript`: chip `applescript · N`; list row has a "Generated AppleScript skill" accordion with returned path and generated `header`; detail page shows path, application name, untrusted-reference caveat and per-source accordions (path, component, suites with descriptions, includes) from raw detail facts. No files/header expected in detail.
- Unknown types, non-object entries, malformed/missing `sources` degrade without crashing or logging content. Polling/outage/no-capability views unchanged.
- Tests: `client/tests/mac-capabilities.spec.ts`. Run via `scripts/qa.sh` (isolated home/port). Result: 20/21 pass; the SPA fallback test fails until the service allowlist serves `/agents.md` and `/applescript` leaf routes (service-owned).
