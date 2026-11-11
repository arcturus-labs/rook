---
type: task
status: done
board_order: 4400
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: []
status_history:
  - "2026-11-11 | created -> todo"
  - "2026-11-11 | todo -> in_progress"
  - "2026-11-11 | in_progress -> done; user walkthrough approved, merged locally, archived"
---

# Injectable WebMCP — 1

Planning directory: `TASKS/COMPLETE/2026-11-11-injectable-webmcp-1/` ([brainstorm](./brainstorm.md) · [todos](./todos.md)). Completed 2026-11-11. See [outcome](./outcome.md).

## Desired outcome

Given an existing injectable WebMCP package, Rook can inject it into the matching website from a filesystem artifact store, and report failures. Tools reach agents through the existing discovery relay, which generates the skill from live tools, so a failed injection publishes nothing. Authoring such packages is **out of scope** ([WebMCP injection authoring — 1](../../KANBAN/webmcp-authoring-1.md)).

Reference package and target: `rook-capabilities/sites/chimera-webmcp/tools.js` for https://chimera-vocal-synth.vercel.app/. Visiting that site should inject the tools; on success the corresponding skill turns on; on failure the failure is logged and the agent never learns of the tools or skill. Visual/provenance labeling of injected artifacts is deferred to [Artifact source labeling — 1](../../KANBAN/artifact-source-labeling-1.md).

The components must generalize to other injectable things later, without combining the WebMCP-injection use case with the existing discovery/relay use case. Different injected scripts inside the same Chrome extension, kept modular.

## Acceptance criteria

Agreed in planning (see the [brainstorm](./brainstorm.md) agreement section and [todos](./todos.md)).

- [ ] Visiting https://chimera-vocal-synth.vercel.app/ (and a deep path of it) injects the vendored package from `demo-artifact-store`; its tools are callable through the existing WebMCP transport and Rook generates their skill.
- [ ] Any injection failure is retried with exponential backoff, logged in the extension console and, once retries are exhausted, leaves the agent unaware of the package; the page's own tools are untouched.
- [ ] Works on a page that already publishes its own native WebMCP tools (both sets remain callable); a colliding name logs a failure.
- [ ] Reactivation does not re-inject an installed package (page marker `installed`/`gave_up`).
- [ ] `ARTIFACT_STORES` (defaults: `demo-artifact-store` and `ROOK_HOME/artifact-store`) and gitignore-style `match` patterns work as specified; the activation response always carries `injections`.
- [ ] `ARCHITECTURE/`, `PRODUCT/`, `docs/rook-setup.md` updated.
- [ ] Independent product QA in an isolated home and port, plus a user-attended walkthrough approved before integration.

## Related work

- [WebMCP injection authoring — 1](../../KANBAN/webmcp-authoring-1.md): authoring/generation of injectable packages, deferred.
- [Artifact service — 1](../../KANBAN/artifact-service-1.md): the broader durable-artifact work; this task takes only the slice needed to hold injected packages and mark their source.
- [WebMCP owner: most recently focused tab — 1](../../KANBAN/webmcp-owner-most-recent-focus-1.md): fast-follow; closes the unfocused-owner edge.
- [Log visibility in the UI — 1](../../KANBAN/log-visibility-ui-1.md): deferred; injection failures are logged to the extension console for now.
- [Artifact source labeling — 1](../../KANBAN/artifact-source-labeling-1.md): deferred provenance/labeling.
- [Remove the database](../../KANBAN/remove-database-in-memory-environments.md): flagged for reconsideration; affects where packages are stored.
- [Chrome observer WebMCP lifecycle](../../../ARCHITECTURE/external-observers.md#native-webmcp-owner-lifecycle) and [WebMCP transport](../../../ARCHITECTURE/environment-service.md#webmcp-transport).
