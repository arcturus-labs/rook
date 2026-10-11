---
type: task
status: todo
board_order: 1000
created: 2026-10-10
touched: 2026-10-10
source_issue: ""
tags: []
status_history:
  - "2026-10-10 | created -> todo"
---

# Incorporate WebMCP

## Desired outcome

Adopt WebMCP quickly enough to use it in Rook's earliest demos. Prioritize this task before [Demo — 1](demo-1.md), which will be based on this integration rather than an llms.txt-only demonstration.

Source conversation: https://chatgpt.com/c/6ac944fe-aed8-83e9-9ab7-249a1f13446d

The conversation contents have not been retrieved or reviewed. Obtain a transcript/export or accessible shared copy before deriving technical requirements from it.

## Candidate integrations

User-provided references to evaluate for rapid adoption:

- https://github.com/nathan-gage/webmcp-bridge — described by the user as a bridge connecting WebMCP to a local MCP server.
- https://github.com/agentcathq/webmcp-react — described by the user as a command-line bridge.

These descriptions have not been independently verified. Read each project's documentation during planning to confirm its actual role, compatibility, setup, and limitations before choosing an approach.

## Initial scope

Find the smallest useful end-to-end WebMCP integration: a website exposes a capability, Rook makes it available in the context of the user's active environment, and a Pi agent uses it to accomplish a concrete demo action. Validate current browser/API support and choose the integration mechanism during planning; do not assume WebMCP is interchangeable with a conventional remote MCP server.

Prefer a narrow, repeatable demonstration over broad platform coverage. Site, action, transport, lifecycle behavior, and permission boundaries remain to be agreed.

## Planning to-dos

- [ ] Review the linked conversation with the user and extract decisions and demo ideas.
- [ ] Verify current WebMCP APIs, browser/version requirements, and usable demo sites or fixtures.
- [ ] Evaluate the two candidate integrations above; prefer reusing a suitable bridge over building equivalent infrastructure for the early demos.
- [ ] Agree the minimum Chrome observer → Rook → Pi integration, including discovery, invocation, active-tab/environment lifecycle, and error handling.
- [ ] Define user authorization for actions; website-provided tools/context must not grant permission by themselves.
- [ ] Choose one early-demo action and a reproducible real-browser/real-agent QA procedure.
- [ ] Create `TASKS/WIP/webmcp-1/brainstorm.md` and template `todos.md` when brainstorming begins; finalize the execution checklist only after explicit planning approval.
- [ ] Update Demo — 1 with the selected WebMCP scenario, prerequisites, and walkthrough.

## Proposed acceptance criteria to finalize in planning

- A supported real browser discovers a site's WebMCP capability and makes it usable by Pi through the agreed Rook integration.
- A real agent completes the selected action with observable results, respecting user approval boundaries.
- Setup, browser requirements, limitations, diagnostics, and reproducible demo steps are documented.
- Demo — 1 references the validated scenario and its prerequisites.

Task captured and prioritized; not yet dispatch-ready.
