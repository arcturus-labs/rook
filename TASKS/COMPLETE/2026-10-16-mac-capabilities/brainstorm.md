# Brainstorm: Mac application guidance, skills, and scripting dictionaries

Official task: [mac-capabilities](mac-capabilities.md)
Planning directory: `TASKS/COMPLETE/2026-10-16-mac-capabilities/`
Execution plan: [todos.md](./todos.md)
Status: planning complete; serial implementation authorized after awareness

## Initial user details and shared foundation

Plan jointly with [Mac awareness](../2026-10-16-mac-observer/brainstorm.md), implement only after awareness works and is separately committed. The shared brainstorm preserves the full chronological research, chat, and user-edited Round 1. Both execution plans remain untouched templates pending explicit completion of brainstorming.

The user wants capabilities associated with the native app in use, analogous to Chrome's independently discovered llms.txt, Agent Skills, and WebMCP. App identity is `mac:<bundleId>`, confirmed by read-only inspection of Old Rook's architecture. Reuse only that naming convention, not its dwell, Accessibility, execution bridge, or lifecycle patterns. The bundle discovery directory is `Contents/Resources/Agent/`, not AgentCapabilities. Guidance filename/layout still need final confirmation.

## Agreed direction from chat

1. Faithfully expose whatever information the app's scripting dictionary actually contains, making it understandable to the agent without embellishment, invented workflows, unsupported examples, or claimed capabilities.
2. The user proposed publishing the dictionary as-is if its well-known format is sufficient, rather than automatically recasting it as an Agent Skill. Treat scripting dictionaries as a distinct capability type, analogous to existing llms.txt, WebMCP, and skill types. `.sdef` is XML describing the scripting interface; it is not executable AppleScript source.
3. Publisher-authored Agent Skills and AGENTS.md are used as-is and are separate capability types. Do not silently convert AGENTS.md to llms.txt or scripting dictionaries to publisher-authored skills. Exact API identifiers and materialized file layout still need agreement; `agents_md` and `applescript` are proposals.
4. The agent executes AppleScript and inspects application state through its own local tools. No Rook execution adapter, call-tool route refactor, JSON-schema conversion, or central action approval gateway. App Intents are excluded for now. Built-in MCP integration is not an agreed deliverable.
5. User agreed that macOS Automation permission applies to the actual agent execution host, not automatically the observer, and agents without local execution tools can only read the descriptions. Discovery does not authorize execution or prove the app is running.
6. The user explicitly does not require Rook to detect successful execution: Rook is deterministic code; what matters is that the agent can inspect the app's state through AppleScript or its other tools. No action-result presence callback is needed. Observer presence retains the normal service-owned TTL lifecycle.
7. Do not modify signed third-party app bundles. Publisher-owned bundle files and any user-owned sidecars must remain distinct. A user-sidecar mechanism has not been approved.

## Inspection and technical constraints

- Current service handlers accept `skill`, `llms_txt`, and `webmcp`; client `Capability` and `EnvironmentList` unions in `client/src/api.ts` and views in `client/src/App.tsx` enumerate these types. New `agents_md`/AppleScript capabilities need real handler, validation, persistence/materialization, response, and client coverage; they are not simply renamed existing skills.
- `service/services/artifact/webmcp.ts` generates a skill from raw WebMCP definitions today. That is a useful comparison, not a requirement to generate a skill for every new artifact type.
- Current browser-specific `/rook/webmcp/call-tool` and gateway remain unchanged for this direction.
- Local read-only inspection found Finder.sdef and Notes.sdef; Notes.sdef includes the system CocoaStandard.sdef through an XML include. Publishing only the top-level raw file may leave essential definitions elsewhere. Decide how to package needed includes without arbitrary external entity/URL access or leaking local absolute paths.
- TextEdit declares scripting support without an OSAScriptingDefinition key. Absence of that key is not proof of no dictionary. Discovery extraction/fallback scope needs a bounded design, and must not send actions or cause permission prompts merely to observe.
- Bounds, UTF-8/text handling, failure isolation, untrusted-content handling, and existing activation body limits must be respected. Raw content is not approval. Never fetch arbitrary XML references or execute discovered scripts.

## Clarification round

The joint Round 2 is in [the Mac awareness brainstorm](../2026-10-16-mac-observer/brainstorm.md#round-2--remaining-delivery-and-representation-decisions). Answer there so the two tasks do not duplicate or contradict decisions. It covers runtime/observation scope, exact discovery layout, raw dictionary packaging, and isolated product QA.

## Subsequent chat decision — pointer-only AppleScript skill

This supersedes the earlier raw-only presentation proposal and answers the related representation/layout questions in the shared Round 2:

- Include AGENTS.md and `Agent/skills/`; skip llms.txt discovery for native apps.
- Introduce an AppleScript capability type, materialized analogously to WebMCP as a short skill named `applescript` containing only SKILL.md.
- Analyze SDEF and plain-text `.applescript` files associated with the app. Generated SKILL.md points to original files rather than reproducing them. Incorporate descriptions actually available in the sources; do not embellish.
- Exact scan scope/association (especially nested apps and internal helpers), description extraction rules, unavailable/stale local paths, and treatment of compiled `.scpt` files remain to be resolved through a real example. No execution bridge is introduced.

### Real installed example research

Read-only scans of `/Applications` and `/System/Applications` found rich SDEF files, but no rich app with both a dictionary and substantive plain-text `.applescript` files. Plain-text examples exist under `/Library/Scripts`; Script Editor contains a dummy source script. Do not falsely attach those unrelated scripts to another app.

Photos (`mac:com.apple.Photos`) is a useful near-match: `/System/Applications/Photos.app/Contents/Resources/Photos.sdef` and 13 compiled `.scpt` files under its bundled Automator actions. Examples:

- `Contents/Library/Automator/Get Selected Photos Items.action/Contents/Resources/Get_Selected_Photos_Items.scpt`
- `Contents/Library/Automator/Export Media Items.action/Contents/Resources/Export_Media_Items.scpt`
- `Contents/Library/Automator/Import Files into Photos.action/Contents/Resources/Import_Files_into_Photos.scpt`

Read the Photos dictionary and used `osadecompile` on Get_Selected_Photos_Items.scpt without executing it. Its source is an Automator `AMBundleAction` with a `runWithInput:fromAction:error:` handler, localization, and logging helpers: an internal action implementation, not a standalone script to run blindly. Dictionary descriptions include “Classes and commands for Photos”, “Import files into the library”, and “Export media items to the specified location as files”. Automator Info.plist descriptions inspected were empty or template placeholders, so do not invent summaries from them.

The Photos example can inform a pointer-only draft, but including compiled `.scpt` must be agreed explicitly; the user's stated scan extensions were SDEF and `.applescript`.

## Example iteration — simplified SDEF index

After reviewing generated Photos and Xcode examples, the user chose a substantially simpler generated skill: list every corresponding SDEF file and its declared suites, and direct the reader to those source files for commands, classes, properties, and other details. Keep published suite descriptions, but do not enumerate command descriptions, classes, or their counts in SKILL.md. This supersedes the temporary all-command-description rendering. The prototype and generated examples reflect this shape; dictionary files themselves remain unchanged.

## Consolidation after shared Round 2 answers

The shared [Question 5 answer](../2026-10-16-mac-observer/brainstorm.md#round-2--remaining-delivery-and-representation-decisions) now records the final representation and links to the tested Photos/Xcode examples. It supersedes earlier raw-only publication and command-description enumeration proposals. The user asked not to reopen reversible implementation details or manufacture another round.

Question 6's original dictionary-copy/extraction problem is no longer necessary: source pointers and directly declared suites are sufficient. Do not resolve includes or expand external entities; preserve include references for agent consultation. TextEdit ships legacy scriptSuite/scriptTerminology files rather than a standalone SDEF on this Mac, so do not quietly expand scope to legacy extraction just to use it in QA. Finder and Notes remain real SDEF discovery examples; choose a disposable artifact for any write proof and verify discovery, materialization, agent reading, and resulting filesystem state separately.

Old Rook foreground monitor inspection found missing-ID/name guards and explicit internal-Rook identity exclusion, but no activation-policy/background-app filter in that monitor. Use a native regular-user-facing-app policy and explicit current Rook identity handling, not its debouncing, title polling, or Accessibility machinery. The user approved targeting this Mac first, script-managed Swift helper, current-focused-only refresh and Chrome-equivalent lifecycle/timing. Broader support can be designed generically without claiming untested macOS/CPU coverage.

## Standing scope decisions (user-approved 2026-10-16)

- **Generated AppleScript skill carries a terse Foreground-and-focus primer** (`service/services/artifact/applescript.ts`, committed `078f04d`): prefer background `tell application` object commands; `launch` starts backgrounded, `activate` foregrounds; always target the app explicitly because the user shares the Mac; `tell application "System Events" / tell process "Name"` for UI actions; UI scripting stays focus-sensitive even when targeted (Apple sets `frontmost to true` before menu clicks); on focus loss re-check, retarget, or ask the user for foreground access. Verified against Apple’s UI-scripting guide + community sources; keep primer terse, Finder/Notes-style examples.
- **Focus-sensitive final QA is user-owned.** Automated workers own component reruns, fixture/API/materialization/restart checks and docs; the user performs the final focus pass (focus Finder → confirm capabilities; focus Notes → confirm) because concurrent human focus changes pollute timing-sensitive worker evidence. Disposable fixture apps lose focus quickly; Finder/Notes hold it.
- **Known `/private` path defect (low severity):** bundles under `/tmp` or `/var` fail discovery due to standardized-vs-raw path comparison; no stale/unsafe behavior. Worker must fix or explicitly disposition before acceptance.

## Readiness

The user concluded brainstorming, accepted the Finder/Notes/disposable-filesystem-artifact QA approach, and authorized TDD implementation, autonomous independent product/agent QA, local integration, and immediate serial dispatch after awareness is working and separately committed. No human QA gate or further questionnaire. The [execution checklist](todos.md) is populated and starts by consulting observer capabilities-findings.md (normally in TASKS/COMPLETE/2026-10-16-mac-observer after archival). No worker/worktree is assigned until awareness integration and the clean-main gate pass.

The observer's checklist ends by reminding the orchestrator to launch this task immediately. Both tasks retain their own branches/worktrees/commits and outcome evidence. Native guidance is Agent/agents.md; standard authored skill and generated AppleScript entries remain SKILL.md. Current pre-existing unrelated main-checkout backlog edits block initial worktree dispatch; preserve them pending authorized disposition rather than bypassing project policy.
