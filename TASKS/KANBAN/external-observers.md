---
type: task
status: todo
board_order: 4000
created: 2026-10-01
touched: 2026-10-04
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# External observers

Starter design: [External observers](../../ARCHITECTURE/external-observers.md). MVP needs discussion before implementation.

Start with Chrome and Mac accessibility observers, likely under `observers/`. Both call activation/deactivation with their observer source. Chrome reports `web:<URL>` environments and discovers published capabilities (e.g. llms.txt, well-known agent files, A2A cards); URL granularity and formats remain open. Mac reports applications using accessibility. App-specific observers may follow.

Connect the user's actual environments to the service. External observers include a Mac accessibility daemon that detects applications and detailed app context; a Chrome extension that observes pages, visible text, and selections and can perform authorized page changes or interactions; and participating environments that directly report their own state changes.

Preserve useful subtype detail such as vaults, channels, workspaces, and projects rather than only identifying the foreground app. Browser observation may help overcome cold start on sites without published agent capabilities. Logged-in access, permissions, supported actions, event transport, and which observers to build first remain undecided; access to a browser session is not blanket authorization to use account data or perform actions.

## Planning to-dos

- [ ] Agree on the external observers MVP and create a separate implementation task describing its scope, exclusions, acceptance criteria, and product QA expectations.
- [ ] Review and finalize the starter sketch in `ARCHITECTURE/external-observers.md`, including the longer-term design, MVP boundary, and unresolved decisions. Draft created and linked from the architecture index.

## Related work

- [Environment service](environment-service.md)
- [Define first demo](define-first-demo.md) will select the minimum external observation needed; this does not require implementing every observer or platform.
