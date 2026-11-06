---
type: task
status: done
created: 2026-11-06
touched: 2026-11-06
---
# Extension-owned WebMCP transport

Move incoming tool SSE from the page into the extension, eliminating Rook-triggered site local-access prompts. Native execution stays in the elected document; preserve document/token validation, bounded recovery, no replay and safe diagnostics. Explicit user authorization: implement directly on main.

Plan/evidence: `TASKS/COMPLETE/2026-11-06-webmcp-extension-transport/`. See [outcome](outcome.md), [execution](todos.md), and [browser evidence](public-site-evidence.json).

Completed on main: 123 Chrome tests and 69 service tests passed; real public PizzaMaker success/error journeys passed with local/loopback permissions denied and no page-origin Rook requests. Extension rebuilt. Production untouched. User confirmed on 2026-11-06 that it works perfectly; final acceptance and orphaned relay-worktree/process cleanup recorded in the outcome. No outstanding gates.

Acceptance: real public HTTPS tool invocation with site local access denied, no page-origin localhost traffic, regression/lifecycle checks, updated setup and architecture. Do not alter production service/settings/data.
