# Rook for OpenCode v2

Local checkout-bound adapter targeting **OpenCode 2.0.29**, not v1. Native loader and types verified; actual model use is **unverified due to existing host authentication failures**. No public package or installer.

Run `npm ci` in this directory (and in `service/` for canonical configuration dependencies). Keep this checkout available. In a disposable project's `opencode.json`:

```json
{"plugins":["/absolute/path/to/rook/plugins/opencode"]}
```

Use ordinary OpenCode with that project cwd. This uses `@opencode/plugin` v2 `Plugin.define/setup`; not v1 experimental hooks. The native skill registry receives canonical skill content/path/description, on demand. Other skills/instructions remain intact. A conflicting `rook` skill ID fails explicitly rather than overwriting it.

Context and compaction request hooks append one exact-deduplicated service URL plus verbatim shared lifecycle instructions; title/generate requests are not modified. Guidance is reinjected on primary model requests including tool continuations, and separately on compaction requests. It does not alter persisted history, replace summary prompts, or guarantee model summary fidelity. Later plugins can supersede instructions. Registrations are disposed on unload/setup failure.

Configuration directly reuses `service/config.ts`, including checkout-relative `.env`, cwd-relative ROOK_HOME and validation. It resolves on setup/reload, not every model call. Invalid settings fail with a generic diagnostic. No startup request, custom tool, heartbeat, read reactivation, unsolicited event or authorization expansion. Existing host shell/file tools must be enabled and permitted; consult canonical skill and instructions for presence/known-ID/privacy boundaries.

`npm test` runs component tests plus the real installed loader/API server, temporary project/config and loopback request trap. `npm run typecheck` checks against pinned actual v2 declarations. Tests require Node >=24, installed OpenCode 2.0.29, service dependencies; owned temporary server/project are removed. They do not require a model or inspect credentials. Normal host-managed cache/database initialization can occur; no normal settings are edited.

Troubleshoot using native plugin status and host diagnostics. Skill/plugin lists may be empty before location initialization finishes; loader tests initialize and poll native state. Do not expose raw provider errors (they may echo key fragments), credentials or private capability content. No live model-backed fixture, outage, saved-ID recovery or compaction result is claimed for this adapter until target-host authentication is repaired and QA rerun. Desktop/WebMCP use is unverified.
