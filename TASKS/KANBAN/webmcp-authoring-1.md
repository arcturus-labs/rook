---
type: task
status: todo
board_order: 4450
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: []
status_history:
  - "2026-11-11 | created -> todo"
---

# WebMCP injection authoring — 1

Soon, but not yet planned or dispatch-ready. Do this after [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md) establishes what a package must contain and how it is verified.

## Desired outcome

A repeatable way to produce injectable WebMCP packages for websites: the injectable `tools.js`, its tests, and the agent-facing skill. Today these are produced by hand in the separate `rook-capabilities` repository (`sites/chimera-webmcp`, `sites/youtube-watch-webmcp`, `sites/airbnb-webmcp`, `sites/reddit-webmcp`).

## Include

- **Write a skill for authoring injectable WebMCP tools**: extend `rook-capabilities/.agents/skills/prototype-webmcp-tools` with what Injectable WebMCP — 1 established about the package contract: only append tools via `registerTool`; register every tool with the injector-provided `AbortSignal`; resolve on success and throw on any failure (the injector retries with backoff, aborting each failed attempt's signal first); prefix tool names so they cannot collide with the site's own; never disturb tools already on the page; don't assume the page is ready; match patterns in the store index use gitignore-style globs over environment IDs.

## Open topics

- The package format Injectable WebMCP — 1 settles (manifest, success/failure contract), and how authored packages conform to it.
- Where authoring happens (rook-capabilities, an agent skill, a Rook feature) and how finished packages reach Rook. Authored artifacts are written to the default personal store, `ROOK_HOME/artifact-store`, which Injectable WebMCP — 1 adds to the `ARTIFACT_STORES` configuration; authoring must use that directory and the store index format.
- Authoring for sites that require login; background site-search APIs (from the rook-capabilities backlog).
- Testing and verification a package must carry before it is published.

## Related work

- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)
- [Artifact service — 1](artifact-service-1.md)
