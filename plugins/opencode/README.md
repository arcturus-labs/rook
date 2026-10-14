# Rook for OpenCode v2

Local checkout-bound adapter targeting **OpenCode 2.0.29**, not v1. Native loader and types verified; actual model use is **unverified due to existing host authentication failures**. No public package or installer.

## Install

From the Rook checkout:

```sh
(cd service && npm ci)
(cd plugins/opencode && npm ci)
```

Keep this checkout available. Add the absolute plugin directory to your project's `opencode.json` `plugins` array; **preserve existing entries and other configuration**. A minimal disposable project example is:

```json
{"plugins":["/absolute/path/to/rook/plugins/opencode"]}
```

Start OpenCode from that project cwd with the same `ROOK_HOME`/`ROOK_PORT` configuration as your running service. Review the plugin before enabling it; normal host permissions apply. This uses `@opencode/plugin` v2 `Plugin.define/setup`; not v1 experimental hooks. The native skill registry receives canonical skill content/path/description, on demand. Other skills/instructions remain intact. A conflicting `rook` skill ID fails explicitly rather than overwriting it.

## Update

After updating the Rook checkout, close the OpenCode instance serving this project and refresh dependencies:

```sh
(cd service && npm ci)
(cd plugins/opencode && npm ci)
```

Restart OpenCode for the project. The configured directory loads the adapter and canonical sources directly, so there is no generated Rook bundle to rebuild. If the checkout moved, change only Rook's path in the `plugins` array. Use a new session to verify updated guidance; restarting also refreshes resolved configuration.

## Uninstall

Remove only Rook's directory entry from the project's `plugins` array, leaving other plugins and settings intact. Close/restart the OpenCode instance serving that project and start a new session. Do not delete the whole `opencode.json` file or any shared host database/cache.

This removes the integration from that project, not the Rook service or its environments/settings/data. Existing sessions may retain previously injected context. No public package or global Rook installation was created by these instructions.

## Configuration and lifecycle

Context and compaction request hooks append one exact-deduplicated service URL plus verbatim shared lifecycle instructions; title/generate requests are not modified. Guidance is reinjected on primary model requests including tool continuations, and separately on compaction requests. It does not alter persisted history, replace summary prompts, or guarantee model summary fidelity. Later plugins can supersede instructions. Registrations are disposed on unload/setup failure.

Configuration directly reuses `service/config.ts`, including checkout-relative `.env`, cwd-relative ROOK_HOME and validation. It resolves on setup/reload, not every model call. Invalid settings fail with a generic diagnostic. No startup request, custom tool, heartbeat, read reactivation, unsolicited event or authorization expansion. Existing host shell/file tools must be enabled and permitted; consult canonical skill and instructions for presence/known-ID/privacy boundaries.

## Checks and diagnostics

`npm test` runs component tests plus the real installed loader/API server, temporary project/config and loopback request trap. `npm run typecheck` checks against pinned actual v2 declarations. Tests require Node >=24, installed OpenCode 2.0.29, service dependencies; owned temporary server/project are removed. They do not require a model or inspect credentials. Normal host-managed cache/database initialization can occur; no normal settings are edited.

Troubleshoot using native plugin status and host diagnostics. Skill/plugin lists may be empty before location initialization finishes; loader tests initialize and poll native state. Do not expose raw provider errors (they may echo key fragments), credentials or private capability content. No live model-backed fixture, outage, saved-ID recovery or compaction result is claimed for this adapter until target-host authentication is repaired and QA rerun. Desktop/WebMCP use is unverified.
