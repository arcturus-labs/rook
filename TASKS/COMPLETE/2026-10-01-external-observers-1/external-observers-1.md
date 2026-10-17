---
type: task
status: done
board_order: 4000
created: 2026-10-01
touched: 2026-10-08
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
  - "2026-10-08 | todo -> in_progress"
  - "2026-10-08 | in_progress -> done"
---

# External observers — 1

Complete. Merged as `b354050`; branch and worktree removed. No remote push.

- Commits: `ae6b144` implementation plus round 1 fixes, `cbe64ba` rounds 2 and 3 revisions, `0ef67be` docs reconciliation.
- Extension 13/13, service 12/12, isolated client QA 12/12; typechecks and builds green on merged `main`.
- Three show-me rounds driven by the user, with explicit approval recorded.

Outcome and artifacts: [external-observers-1](outcome.md).
Future work backlog: [external-observers.md](../../../BACKLOG/external-observers.md).
Architecture: [External observers](../../../ARCHITECTURE/external-observers.md).

## Agreed scope

Unpacked Manifest V3 Chrome extension in `observers/chrome/`, plain TypeScript, libraries allowed where they keep it simple. No Mac observer, no page text or selections, no page actions, and no environment- or artifact-service changes.

- Identity `web:<normalized URL>`; trailing slash stripped, query and fragment dropped.
- Full page URL always activates; ancestor levels activate only when `<level>/llms.txt` is found. One activate call per environment ID.
- Background service worker fetches with credentials included by default, switchable to anonymous. Parallel probes, 5s timeout, 256 KiB cap, 1h TTL cache of hits and misses.
- Dwell-based activation and deactivation (defaults 0s and 10s, capped at 30s), reference-counted per environment ID, state persisted in session storage.
- Metadata is exactly `{url, title, favicon_url?}`. No reminders.
- `<all_urls>` host permission; hard skips for non-`http(s)`, the Rook loopback origin, and incognito, plus a user-editable denylist.
- Service unreachable: log and drop, no retry queue.
- Options page backed by `chrome.storage` holds all settings.

## Acceptance criteria

- Visiting a nested fixture page activates the full URL plus only those ancestors carrying `llms.txt`, verified through a real service and real Chrome.
- SQLite and the Rook client both show the expected environments, capabilities, and metadata.
- Deactivation respects the dwell window; a shared ancestor survives while a sibling tab remains open.
- Diagnostics expose no page content, capability content, or metadata.
- Service tests, typecheck, and build stay green; extension typecheck and build green.

## Blocking gates before merge

Both gates come after the worker's own checks and product QA are complete. Neither may be self-certified.

1. **User show-me QA.** The worker stops and hands the running product to the user to drive directly, with a walkthrough and the evidence from its own QA. Merge waits on explicit user approval.
2. **Pattern review and docs reconciliation.** A final back-and-forth on the patterns that actually emerged building the first observer, followed by updates to `ARCHITECTURE/external-observers.md` and the product-level observation model in `PRODUCT/README.md`, so later observers inherit them. Genuinely deferred findings go to [external-observers.md](../../../BACKLOG/external-observers.md).

## Known limitation

Chrome quitting or crashing sends no deactivation, so affected environments stay active until the service restarts. The service-side inactivity timeout is deferred to [environment-service.md](../../../BACKLOG/environment-service.md).

Start with Chrome and Mac accessibility observers, likely under `observers/`. Both call activation/deactivation using environment identity, independent of which observer detected it. Chrome reports `web:<URL>` environments and discovers published capabilities (e.g. llms.txt, well-known agent files, A2A cards); URL granularity and formats remain open. Mac reports applications using accessibility. App-specific observers may follow.

Connect the user's actual environments to the service. External observers include a Mac accessibility daemon that detects applications and detailed app context; a Chrome extension that observes pages, visible text, and selections and can perform authorized page changes or interactions; and participating environments that directly report their own state changes.

Preserve useful subtype detail such as vaults, channels, workspaces, and projects rather than only identifying the foreground app. Browser observation may help overcome cold start on sites without published agent capabilities. Logged-in access, permissions, supported actions, event transport, and which observers to build first remain undecided; access to a browser session is not blanket authorization to use account data or perform actions.

## Logging

Use standard platform logging from the start (Chrome extension diagnostics; macOS Logger/unified logging). Cover observer lifecycle, observations sent, API results, and errors with useful context. Document where to inspect logs; avoid page content, capabilities/reminders, arbitrary metadata, secrets, and sensitive URLs. Verify failures are diagnosable without ad hoc logging.

## Planning to-dos

- [x] Select a basic observer for this iteration; agree scope, exclusions, acceptance criteria, and product QA. Carry deferred work into the future card. ~ Chrome selected; four brainstorming rounds plus two in-chat resolutions.
- [x] Review and finalize the starter sketch in `ARCHITECTURE/external-observers.md`. ~ Nested observation and Chrome behavior documented; general observation model added to `PRODUCT/`.

## Related work

- [Environment service — 1](environment-service-1.md)
- [YouTube demo](../../KANBAN/youtube-demo.md) will select the minimum external observation needed; this does not require implementing every observer or platform.
