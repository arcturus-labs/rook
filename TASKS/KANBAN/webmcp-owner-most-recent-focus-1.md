---
type: task
status: todo
board_order: 4455
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: [fast-follow]
status_history:
  - "2026-11-11 | created -> todo"
---

# WebMCP owner: most recently focused tab — 1

**Fast-follow** to [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md): do it right after that task lands. Not planned, not dispatch-ready.

## Desired outcome

When several tabs share one environment ID, the **most recently focused** tab becomes the WebMCP owner, so the user chooses which page agents talk to by focusing it. Today the first eligible tab keeps ownership until it closes or navigates away.

This also closes an edge left open by Injectable WebMCP — 1, which injects into the tab that activates (the focused one): an unfocused first-opened owner would otherwise have no injected tools. With this rule the owner is always the tab that was just activated and injected.

## Notes

- Behavior change to the owner election in the Chrome observer (`electOwners`, `observers/chrome/src/webmcp-owner.ts`) and to the documented rule in [External observers](../../ARCHITECTURE/external-observers.md#native-webmcp-owner-lifecycle) ("preserves the first eligible owner").
- Ownership transfer already replaces the registration, stops the old relay and settles pending calls. Consequence to accept: switching focus between duplicate tabs cancels a call still running in the previous owner.
- Decide: tie-breaks, what happens when the owner closes (transfer to the most recently focused remaining duplicate), and how focus reaches the election (the observer already reports the focused tab).
- Tests for `electOwners`, and product QA with two tabs of the same site (e.g. two Chimera tabs): focusing each moves ownership and tool calls follow.
- Truly concurrent use of two identical pages remains a backlog item: [BACKLOG/external-observers.md](../../BACKLOG/external-observers.md).

## Related work

- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)
