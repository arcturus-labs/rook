---
type: task
status: in_progress
board_order: 1500
created: 2026-10-12
touched: 2026-10-12
source_issue: ""
tags: []
status_history:
  - "2026-10-12 | created -> todo"
  - "2026-10-12 | todo -> in_progress"
---

# Chrome side panel — 1

## Desired outcome

Clicking the Rook Chrome extension toolbar icon opens a side panel containing the Rook client and observer options/settings beside the current webpage, within the same browser window. Users can inspect environments and configure the observer without switching to a separate tab.

Promoted from `BACKLOG/external-observers.md`. User skipped brainstorming and authorized worker start. Worker/run recorded below at dispatch.

## Proposed approach

Use Chrome's native Side Panel API rather than injecting UI into websites. Reuse the existing Rook client and observer settings, adapting their layout for narrow widths. Keep settings accessible when the local service is unavailable, with clear service status and recovery behavior. These implementation recommendations remain to be validated during planning.

## Agreed plan (brainstorming skipped by user)

Planning directory: [TASKS/WIP/chrome-side-panel-1/](../WIP/chrome-side-panel-1/): [execution plan](../WIP/chrome-side-panel-1/todos.md). No brainstorm document for this task.

The existing Rook client is reused directly, not forked or reimplemented; panel-specific work stays in the embedding shell and narrow layout. Toolbar click opens the native side panel beside the page in the same window. Observers settings remain usable offline and existing standalone entry points stay available. Coordinate overlapping WebMCP observer/client writes before browser/transport changes.

## Acceptance criteria

- Clicking the toolbar icon summons the panel alongside the current page, in the same window.
- The panel exposes both the Rook client and observer settings without requiring a separate tab.
- Environment/capability inspection remains usable at panel widths.
- Settings remain usable offline; client outage and recovery states are clear.
- Panel interactions do not break existing page observation or WebMCP behavior.
- Setup, supported Chrome requirements and a reproducible real-browser walkthrough are documented.

## Related work

- [WebMCP — 1](webmcp-1.md): coordinate observer/client integration; avoid concurrent overlapping implementation.
- [Demo — 1](demo-1.md): the panel can make environment discovery and agent actions easier to demonstrate.
