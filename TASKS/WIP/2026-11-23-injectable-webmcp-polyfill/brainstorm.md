# Brainstorm: Injectable WebMCP polyfill support

Official task: [TASKS/KANBAN/injectable-webmcp-polyfill.md](../../KANBAN/injectable-webmcp-polyfill.md)
Planning directory: `TASKS/WIP/2026-11-23-injectable-webmcp-polyfill/`
Execution plan: [todos.md](todos.md)
Status: implementation authorized

## Summary & context

User asked to start this task, using further brainstorming only if necessary. Scope is established by the task card and earlier conversation: injectable packages should register WebMCP tools on normal Chrome pages without native WebMCP flags. Existing injector runs store-held package text in the main world, and the relay separately discovers document.modelContext tools. A parallel worker on branch webmcp-observer-refactor implements native/new Tool API and page-polyfill consumption; this task supplies a fallback only where absent.

## Decisions & boundaries

- Preserve native or existing page-provided document.modelContext; do not replace it, layer a second catalog over it, or duplicate tools.
- Install a standards-aligned fallback only when needed for a Rook injectable package; no universal injection on every visited page.
- Preserve package registration/AbortSignal contract, retries, document scoping, logs/redaction and post-install reconcile seam.
- Keep installation local and packaged with extension: no runtime CDN/npm downloads or remote code execution.
- Do not solve CSP-blocked arbitrary package text execution here; injectable-userscripts-fallback owns that. Do not weaken CSP or add broad permissions as a shortcut.
- No relay/gateway/service refactor, multi-tab handling, MCP server or host notices. Single writer in separate pre-created worktree; relay worker owns webmcp-*.ts, worker.ts, service and shared live-catalog docs.

## Default / reversible calls

- Prefer a pinned upstream W3C WebMCP polyfill (https://github.com/w3c-oss/webmcp-polyfill) after checking its current documented API, license, artifact and Chromium MV3 packaging compatibility. Record provenance/version/license. If incompatible, escalate rather than authoring a competing WebMCP implementation or weakening browser security.
- Load the bundled fallback in the exact target document's MAIN world before package registration. Reuse it across packages and activations; handle concurrent installers without duplicate installation.
- Native support and existing compatible polyfills remain untouched. An unusable existing context should produce a safe failure, not overwrite page state.

## Agreement & readiness

User authorized implementation/delegation now. No unresolved user-level product choices. Independent QA: use isolated extension profile/service home/nonproduction port, native flag disabled; activate a real fixture matching an injection and verify fallback install, package tools and actual execution, repeated activation/no duplicates, multiple packages, navigation isolation, and existing context preservation. Final Rook agent→service→relay execution depends on the parallel relay bridge; record dependency and keep task awaiting integration verification if not yet available. Tests alone are not product QA.
