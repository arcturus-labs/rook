---
type: task
status: done
board_order: 5200
created: 2026-10-16
touched: 2026-10-16
source_issue: ""
tags: [macos, external-observers, capabilities, applescript]
status_history:
  - "2026-10-16 | created -> todo (joint conversational brainstorm; depends on mac-observer)"
  - "2026-10-16 | todo -> in_progress (observer accepted/integrated/archived; service contract worker launched from 5f06306)"
  - "2026-10-16 | in_progress -> done (integrated into main d50a09b; live QA accepted by user; fresh-agent Finder proof closed by acceptance, not run)"
---

# Mac application guidance, skills, and AppleScript capabilities

## Desired outcome

After [mac-observer](../2026-10-16-mac-observer/mac-observer.md) proves and separately commits awareness/presence, discover and propagate native application guidance, Agent Skills, and AppleScript scripting dictionaries as distinct capability types. Preserve publisher content and dictionary facts without embellishment. The AppleScript type materializes as a short single-file `applescript` skill listing original SDEF paths and their declared suites with source-provided suite descriptions, analogous to WebMCP materialization. The agent invokes AppleScript directly using its own host tools; no Rook execution adapter or call-tool dispatch changes are required.

Planning is complete. User authorized autonomous TDD implementation, automated product/agent QA, and local integration in series after mac-observer, with separate commits and no human QA gate. Observer prerequisite accepted and locally integrated at `369fe6b` (ancestry `97195e9`); findings archived. Provisioned four clean isolated component/integration trees from committed main `5f06306`. Service contract worker started via workflow `55197c2b-a410-4300-8635-83c8decc7051`, gpt-6.1-sol medium; ownership and progress in todos.md. Discovery/client wait for its committed contract. App Intents are excluded for now; built-in MCP support is a candidate extension, not an agreed deliverable.

## Agreed scope and acceptance

- Publisher-owned directory is `Contents/Resources/Agent/`, with `agents.md` and `skills/<name>/SKILL.md` plus supporting text files. Skip native llms.txt discovery. No manifest pointer or user-sidecar mechanism is required; never modify installed signed apps.
- App identity follows `mac:<bundleId>` as confirmed in Old Rook's architecture; reuse the naming convention, not old control/lifecycle implementation.
- Generate only `applescript/SKILL.md`: source SDEF paths, each file's declared suites and their published descriptions, and directions to read the files for command/class details. No command/class enumeration, dictionary copies, invented workflows, loose scripts, internal script indexing, or decompilation. Nested-app files remain attributed to their components. Do not resolve XML includes or external entities; preserve reference pointers. The approved Photos/Xcode examples and tested prototype are in WIP.
- Application-provided `agents.md` and Agent Skills stay as authored and remain different capability types. New API types are `agents_md` and `applescript`; existing `skill` and `llms_txt` are not interchangeable with them.
- Rook discovers/materializes knowledge; the agent uses its own tools for execution and state inspection. No execution bridge, JSON-schema tool conversion, or action-result presence notification is needed. Client/API support for the new types is part of this task.
- macOS Automation permission belongs to the actual agent execution host, not automatically the observer. No central Rook execution/approval gateway is added. Saved definitions do not prove the app is running, scriptable in practice, or authorized.

## Planning

Completed artifacts: `TASKS/COMPLETE/2026-10-16-mac-capabilities/`. Outcome: [outcome.md](outcome.md).

- [Brainstorm](brainstorm.md)
- [Approved TDD execution plan](todos.md).

First read observer `capabilities-findings.md` and outcome, normally under `TASKS/COMPLETE/2026-10-16-mac-observer/` after archival; useful findings inform implementation but do not expand scope. Automated QA must prove real Finder/Notes discovery, fixture publisher artifacts, filesystem materialization/client rendering, and a fresh agent's skill/dictionary-guided disposable Finder operation where host permissions allow. Never substitute shell execution as false proof of AppleScript success.

Implementation prerequisite: awareness working and separately committed/integrated; findings available; clean committed main; orchestrator-provisioned `.worktrees/mac-capabilities` on `mac-capabilities`. Standing authorization is to launch immediately when these gates pass, without further human QA/approval.
