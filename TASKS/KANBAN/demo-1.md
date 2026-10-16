---
type: task
status: todo
board_order: 2000
created: 2026-10-01
touched: 2026-10-14
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Demo — 1

Demo direction: a Chrome website visit equips a local Pi agent with the website's capabilities, using WebMCP for the concrete demo action.

Prerequisite: [WebMCP — 1](../COMPLETE/2026-10-10-webmcp-1/webmcp-1.md), prioritized before this task per the user's 2026-10-10 decision. Select and validate that integration first, then revise the walkthrough below; the existing llms.txt flow is supporting context, not the final demo scope.

## Walkthrough (validated WebMCP scenario)

Prerequisite setup uses an isolated `ROOK_HOME` and nonproduction ports (never `~/.rook` or 7665): start the service, run the built `dev/fixture-site` server, and launch a dedicated Chrome profile with `--enable-features=WebMCP` plus the unpacked observer from `observers/chrome/` pointed at the service port. Do not seed the core proof.

1. Visit the fixture page in that Chrome profile. The observer discovers its native `document.modelContext` tools and activates `web:<host>:<port>` with an `llms.txt` capability and one `webmcp` bundle.
2. Inspect SQLite: the environment plus raw `webmcp` bundle (and `llms_txt`) are saved; the generated single-file skill exists only as `webmcp/SKILL.md` under the materialized environment directory (no `references/` files).
3. Open the Rook client: the active environment shows `llms.txt` and `webmcp` chips; the `/webmcp` detail view lists the tools and their schemas.
4. Ask the Pi agent which environments are available. It queries Rook, reports the environment, and reads the generated `SKILL.md` plus input schemas.
5. Ask Pi to use the tools. It calls `query_fixture` (structured read) and `set_status` (visible UI mutation) through `POST /rook/webmcp/call-tool`; the fixture banner changes on screen and Pi receives structured results.
6. Optionally demonstrate error-as-result (`fail_deliberately`), dynamic tool registration/removal, duplicate-tab owner handoff, and service-restart reconnect.

The earlier llms.txt-only baseline is replaced by this WebMCP core; llms.txt discovery is retained as supporting context (step 2–3), not the demo action.

## Component contributions

- [Environment service — 1](../COMPLETE/2026-10-01-environment-service-1/environment-service-1.md): existing activation, persistence, listing/detail, and materialized-file slice. No change to its in-flight scope.
- [External observers — 1](../COMPLETE/2026-10-01-external-observers-1/external-observers-1.md): Chrome extension detects the visited site, obtains llms.txt, and activates its environment.
- [Artifact service — 1](artifact-service-1.md): build on the environment service's SQLite path; verify environment/artifact persistence and identify only genuinely missing artifact-service behavior.
- [Rook client — 1](../COMPLETE/2026-10-01-rook-client-1/rook-client-1.md): show the active website and its capabilities through list/detail API calls.
- [Pi plugin — 1](../COMPLETE/2026-10-05-pi-plugin-1/pi-plugin-1.md): Pi integration/instructions for querying environments and reading/using returned capability files.

## Remaining planning

- [x] Complete WebMCP — 1 and select its validated website/action as this demo's basis; revise walkthrough and completion criteria accordingly. ~ Validated fixture scenario recorded; see `TASKS/COMPLETE/2026-10-10-webmcp-1/qa-walkthrough.md`.
- [x] Agree Chrome visit/focus behavior, environment identity, discovery permissions, and activation trigger. ~ Native `document.modelContext` on the focused top-level document; one owner tab per normalized identity; see WebMCP — 1.
- [x] Decide whether well-known skill discovery belongs in this demo or a later iteration. ~ WebMCP invocation is the core; llms.txt/skills are supporting context only.
- [x] Specify setup/run instructions for service, Chrome extension, Rook client, and Pi plugin. ~ Isolated `ROOK_HOME`/port, `--enable-features=WebMCP` Chrome profile, `observers/chrome/` unpacked load, `plugins/pi` plugin.
- [x] Record minimum component scopes and explicit exclusions; no need to complete the full platform. ~ Approval UX, third-party bridge, local MCP shim, and Playwright tool-execution path remain excluded.
- [ ] Prepare the short demo-clip outline and repeatable end-to-end validation. ~ QA evidence and walkthrough are recorded; a clip outline is the only open demo artifact.

## Logging

Use standard component logs for troubleshooting. Document log locations and request correlation across the workflow; do not expose private contents or secrets.

## Completion criteria

- Real Chrome visit triggers activation without manually seeding the environment. ~ Verified against the fixture with `--enable-features=WebMCP`.
- SQLite inspection confirms the expected environment plus raw `webmcp` bundle (and `llms_txt`), with no generated-skill copy persisted.
- Rook client displays the same environment and both capabilities; the `/webmcp` view lists tools and schemas.
- Pi discovers the environment through Rook, reads the generated skill and schemas, and demonstrably calls `query_fixture` and `set_status`, visibly mutating the page UI.
- Optional error/dynamic/owner/restart demonstrations show actual structured results, not only a listing.
- Reproducible setup, running-product evidence, and a short clip outline recorded. Tests alone are not end-to-end product QA.

## Background

[Prior inversion brainstorm in old-rook](../../../old-rook/TASKS/WIP/2026-09-29-invert-rook/brainstorm.md) is historical context; this card records the selected demo.
