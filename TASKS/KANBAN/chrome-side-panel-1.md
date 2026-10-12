---
type: task
status: todo
board_order: 1500
created: 2026-10-12
touched: 2026-10-12
source_issue: ""
tags: []
status_history:
  - "2026-10-12 | created -> todo"
---

# Chrome side panel — 1

## Desired outcome

Clicking the Rook Chrome extension toolbar icon opens a side panel containing the Rook client and observer options/settings beside the current webpage, within the same browser window. Users can inspect environments and configure the observer without switching to a separate tab.

Promoted from `BACKLOG/external-observers.md`. Planning only; implementation not dispatched.

## Proposed approach

Use Chrome's native Side Panel API rather than injecting UI into websites. Reuse the existing Rook client and observer settings, adapting their layout for narrow widths. Keep settings accessible when the local service is unavailable, with clear service status and recovery behavior. These implementation recommendations remain to be validated during planning.

## Planning checklist

- [ ] Agree panel navigation/layout for client versus settings; produce and approve a rendered mockup.
- [ ] Define toolbar-click behavior, panel lifetime across tab/window changes, and whether existing standalone client/options entry points remain available.
- [ ] Decide how to host/reuse client UI inside the extension and honor the configured local-service port, extension CSP and network boundaries.
- [ ] Specify offline settings access, service outage/restart recovery, and narrow-panel usability.
- [ ] Coordinate with WebMCP observer/client changes to avoid overlapping writes or incompatible capability presentation.
- [ ] Create `TASKS/WIP/chrome-side-panel-1/brainstorm.md` and template `todos.md` when brainstorming begins; finalize the execution plan only after brainstorming approval.
- [ ] Define real-Chrome QA and regression coverage for ordinary observation while the panel is open.

## Acceptance criteria to finalize during planning

- Clicking the toolbar icon summons the panel alongside the current page, in the same window.
- The panel exposes both the Rook client and observer settings without requiring a separate tab.
- Environment/capability inspection remains usable at panel widths.
- Settings remain usable offline; client outage and recovery states are clear.
- Panel interactions do not break existing page observation or WebMCP behavior.
- Setup, supported Chrome requirements and a reproducible real-browser walkthrough are documented.

## Related work

- [WebMCP — 1](webmcp-1.md): coordinate observer/client integration; avoid concurrent overlapping implementation.
- [Demo — 1](demo-1.md): the panel can make environment discovery and agent actions easier to demonstrate.
