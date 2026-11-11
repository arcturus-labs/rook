---
type: task
status: todo
board_order: 4465
created: 2026-11-11
touched: 2026-11-11
source_issue: ""
tags: []
status_history:
  - "2026-11-11 | created -> todo"
---

# Injectable WebMCP: `chrome.userScripts` fallback for strict-CSP pages — 1

Follow-up to [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md). Not planned, not dispatch-ready.

## Desired outcome

Injectable packages also work on pages whose Content Security Policy forbids evaluating script text. Today the injector evaluates a package's script text in the page's main world; on a page without `unsafe-eval` that is refused, the injector logs `unsupported` on every attempt, gives up after about a minute and leaves the page untouched.

## Notes

- Candidate: inject through `chrome.userScripts`, which is not bound by the page's CSP. It needs the `userScripts` permission and a per-extension user toggle in Chrome, so decide the setup/consent flow and how the injector detects whether it is available.
- Decide when the fallback is used: only after the evaluation path reports `unsupported`, or whenever available.
- Keep the page marker, backoff, abort-before-retry and logging contract of the existing injector.
- Verify against a strict-CSP page (the worker's hermetic `script-src 'self'` page reproduced the failure) and a real site with a strict policy.
- Update `docs/rook-setup.md`; the extra permission/toggle is a setup step.

## Related work

- [Injectable WebMCP — 1](../COMPLETE/2026-11-11-injectable-webmcp-1/injectable-webmcp-1.md)
- [WebMCP injection authoring — 1](webmcp-authoring-1.md)
