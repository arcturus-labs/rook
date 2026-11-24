---
type: task
status: todo
board_order: 4454
created: 2026-11-23
touched: 2026-11-23
source_issue: ""
tags: [webmcp, injectable, observer]
status_history:
  - "2026-11-23 | created -> todo"
---

# Injectable WebMCP polyfill support

Not planned, not dispatch-ready.

## Desired outcome

Allow Rook's injectable WebMCP packages (`observers/chrome/src/injector.ts`, `observers/chrome/src/injectable-page.ts`) to run on regular Chrome pages without requiring `--enable-features=WebMCP` by ensuring a spec-compliant `document.modelContext` polyfill is available when native WebMCP is absent, while remaining decoupled from the WebMCP relay.

## Notes

- Decoupled from [WebMCP observer refactor](./webmcp-observer-refactor.md): the injector and relay meet only at `document.modelContext` in the page and the post-install reconcile hook in `observers/chrome/src/worker.ts`.
- Can be developed in parallel against the standard `document.modelContext` / `Tool` interface contract ([PR #348](https://github.com/webmachinelearning/webmcp/pull/348)); end-to-end discovery of polyfilled injected tools depends on the relay's main-world polyfill bridge from `webmcp-observer-refactor`.
- Preserve existing behavior when native `document.modelContext` (or a page-provided polyfill) is already present.
- Also coordinate with [Injectable userscripts fallback](./injectable-userscripts-fallback.md) where CSP blocks `AsyncFunction` evaluation.
