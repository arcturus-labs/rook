---
type: task
status: todo
board_order: 2000
created: 2026-10-01
touched: 2026-10-10
source_issue: ""
tags: []
status_history:
  - "2026-10-01 | created -> todo"
---

# Demo — 1

Demo direction: a Chrome website visit equips a local Pi agent with the website's capabilities, using WebMCP for the concrete demo action.

Prerequisite: [WebMCP — 1](webmcp-1.md), prioritized before this task per the user's 2026-10-10 decision. Select and validate that integration first, then revise the walkthrough below; the existing llms.txt flow is supporting context, not the final demo scope.

## Walkthrough

1. Visit a website with an associated `llms.txt` in Chrome.
2. The Chrome extension discovers that content and sends an environment activation to the local environment service.
3. Inspect SQLite: the environment and its `llms_txt` artifact have been saved.
4. Open the Rook client: see the active environment and its capabilities; inspect skills if the demo includes them.
5. Ask the Pi agent which environments are available. It queries Rook and reports the website environment.
6. Ask Pi to use the environment's capabilities. It reads the returned capability path and uses the site's information for a concrete useful response.

The walkthrough above records the earlier llms.txt baseline. Replace its core action with the WebMCP scenario selected in WebMCP — 1; retain llms.txt/skills only where useful to that scenario.

## Component contributions

- [Environment service — 1](../COMPLETE/environment-service-1/environment-service-1.md): existing activation, persistence, listing/detail, and materialized-file slice. No change to its in-flight scope.
- [External observers — 1](../COMPLETE/external-observers-1/external-observers-1.md): Chrome extension detects the visited site, obtains llms.txt, and activates its environment.
- [Artifact service — 1](artifact-service-1.md): build on the environment service's SQLite path; verify environment/artifact persistence and identify only genuinely missing artifact-service behavior.
- [Rook client — 1](../COMPLETE/rook-client-1/rook-client-1.md): show the active website and its capabilities through list/detail API calls.
- [Pi plugin — 1](../COMPLETE/pi-plugin-1/pi-plugin-1.md): Pi integration/instructions for querying environments and reading/using returned capability files.

## Remaining planning

- [ ] Complete WebMCP — 1 and select its validated website/action as this demo's basis; revise walkthrough and completion criteria accordingly.
- [ ] Agree Chrome visit/focus behavior, environment identity, discovery permissions, and activation trigger.
- [ ] Decide whether well-known skill discovery belongs in this demo or a later iteration.
- [ ] Specify setup/run instructions for service, Chrome extension, Rook client, and Pi plugin.
- [ ] Record minimum component scopes and explicit exclusions; no need to complete the full platform.
- [ ] Prepare the short demo-clip outline and repeatable end-to-end validation.

## Logging

Use standard component logs for troubleshooting. Document log locations and request correlation across the workflow; do not expose private contents or secrets.

## Completion criteria

- Real Chrome visit triggers activation without manually seeding the environment.
- SQLite inspection confirms the expected environment and llms.txt content.
- Rook client displays the same environment and capabilities.
- Pi discovers the environment through Rook, reads its exposed content, and demonstrably uses it in the chosen response.
- Any optional skill demonstration shows actual skill access/use, not only a listing.
- Reproducible setup, running-product evidence, and a short clip outline recorded. Tests alone are not end-to-end product QA.

## Background

[Prior inversion brainstorm in old-rook](../../../old-rook/TASKS/WIP/2026-09-29-invert-rook/brainstorm.md) is historical context; this card records the selected demo.
