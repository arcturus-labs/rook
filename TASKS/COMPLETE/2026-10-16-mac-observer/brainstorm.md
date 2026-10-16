# Brainstorm: Mac observer and native application capabilities

Official task: [mac-observer](mac-observer.md)
Planning directory: `TASKS/WIP/2026-10-16-mac-observer/`
Execution plan: [todos.md](./todos.md)
Status: planning complete; implementation authorized; dispatch awaiting clean main

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. For user-facing UI, iterate quick rendered mockups with the user and get them approved before the execution plan is written. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details

## Conversation foundation — 2026-10-16

The user wants native application capability discovery analogous to the web observer's llms.txt, well-known agent skills, and WebMCP. The original research question was whether applications already advertise skills or APIs in a manifest, and, if not, what convention we could design so Rook notices that the app has RPC/API capabilities and discovers how to use them.

The user chose the same sequence as the web observer: first build application observation and prove that using an application activates its environment; do not require capability discovery for presence to work. Reuse the existing web client rather than building another native client UI. Next consider published guidance and agent skills, then connect those skills to exposed application behaviors. Embedding the web client in a native shell was discussed only ambiguously; it is not an agreed requirement.

AppleScript and App Intents were clarified as separate macOS mechanisms. An application can support both, either, or neither, with different coverage. AppleScript dictionaries/Apple Events are an established automation interface; App Intents expose actions primarily through Apple experiences such as Shortcuts, Siri, and Spotlight. Do not describe App Intents as a universal public third-party invocation API. The working umbrella term is application actions, not a settled new capability type called App Intents.

### Research evidence and candidate approaches

- AppleScript: Info.plist can declare `NSAppleScriptEnabled` and `OSAScriptingDefinition`; `.sdef` dictionaries describe commands, types, objects, and parameters. Local read-only inspection found Finder.sdef and Notes.sdef in their app bundles. TextEdit declares scripting support but has no OSAScriptingDefinition key, so this key is not a complete detector. [Apple declaration](https://developer.apple.com/library/archive/releasenotes/AppleScript/RN-AppleScript/RN-10_4/RN-10_4.html); [dictionary structure](https://developer.apple.com/library/archive/documentation/Cocoa/Conceptual/ScriptableCocoaApplications/SApps_creating_sdef/SAppsCreateSdef.html).
- App Intents: Finder and Notes locally contain `Contents/Resources/Metadata.appintents/extract.actionsdata`; Notes' file was confirmed to be JSON. This is evidence of discoverable metadata, not a stable public file-format contract or proof of callable actions. [Apple framework](https://developer.apple.com/documentation/appintents); [experimental Shortcuts/MCP bridge and its limitations](https://github.com/VladUZH/intents-mcp). No bridge was installed or action executed.
- Existing built-in MCP examples: [Sketch](https://www.sketch.com/docs/mcp-server/) has an opt-in local server; [Figma desktop](https://help.figma.com/hc/en-us/articles/35281186390679-Figma-MCP-collection-How-to-setup-the-Figma-desktop-MCP-server) documents a local endpoint; [Xcode](https://developer.apple.com/documentation/xcode/giving-external-agents-access-to-xcode) provides `xcrun mcpbridge`. These were documentation findings, not locally tested integrations.
- [MCP Bundles](https://github.com/modelcontextprotocol/mcpb) package local servers with a manifest, but do not by themselves associate a server with the foreground application.
- No broadly adopted native equivalent of well-known agent skills/app-to-agent discovery was found in the research. This is a bounded search finding, not a claim that no other proposal exists.
- Candidate later convention: a namespaced plist pointer to a bounded manifest and skills inside the signed bundle. Static instructions and interface declarations belong there; live ports, credentials, and document handles do not. Existing signed app bundles must not be modified to install this. User-approved external adapters could support nonparticipating apps.
- Candidate later action architecture: reuse MCP where available and adapt AppleScript or Shortcuts as appropriate. Separate discovery, authenticated connection, execution approval, and live availability. Stable document/workspace targets are essential before actions; never silently execute against whatever becomes frontmost later. Bundle IDs or loopback ports alone do not authenticate an endpoint.

### Repository inspection and authority

- `observers/mac/` contains only `.gitkeep`; no implemented native observer exists. `PRODUCT/environments.md` explicitly says only web observation is implemented. The Mac section of `ARCHITECTURE/external-observers.md` describes intended shape, not working code.
- `PRODUCT/environments.md` and `ARCHITECTURE/external-observers.md` define attention-based activation, no deactivation endpoint, no observer presence reference counts/history, service-owned TTL/GC expiry, and best-effort reporting with no stale retry queue. Saved detail can outlive active presence.
- `observers/chrome/src/core.ts` shows independent focused observations, default refresh of 60 seconds, settings for refresh/service port, and artifact-less leaf reporting. Chrome's 30-second minimum is a platform alarm constraint, not automatically a Mac requirement.
- `service/services/environment/validation.ts` accepts bounded opaque environment IDs, not web-only IDs. `client/src/api.ts` already consumes generic environment IDs and metadata. Reuse these contracts; native identity and metadata fields still need agreement. No new service schema is yet justified for observation.
- Native foreground identification can use NSWorkspace activation notifications/frontmostApplication without Accessibility access. Accessibility may be needed separately for deeper window/document context. [Activation notifications](https://developer.apple.com/documentation/appkit/nsworkspace/didactivateapplicationnotification); [frontmostApplication](https://developer.apple.com/documentation/appkit/nsworkspace/frontmostapplication).
- `BACKLOG/external-observers.md` contains historical reference-counting/deactivation/reconciliation claims that contradict current product/architecture. Do not implement those stale semantics. This task promotes the Mac roadmap; unrelated backlog cleanup is not part of the task.
- Existing unrelated changes in `BACKLOG/agent-plugins.md` and `BACKLOG/environment-service.md` were present before planning and must be preserved.

### Planning status

No implementation has begun. Recommended first slice is app-level observation only; later knowledge/action discovery remains a roadmap, with separate tasks after explicit decomposition. Swift/native helper shape, packaging, permission boundaries, identity, and acceptance tests remain open. `todos.md` remains the unchanged template until the user explicitly finishes brainstorming.

Please reread the official task and add any other desired behavior, examples, constraints, or concerns here before or alongside the answers below.

**Additional user details:**


## Round 1 — High-level unresolved issues

Answer all questions inline; mark unknowns explicitly. Recommendations below are proposals, not decisions. We will append later rounds without deleting your answers.

1. **Question — first delivery boundary:** Shall this first implementation task stop at application observation/presence, leaving guidance files, agent skills, AppleScript/App Intents, and MCP discovery/invocation for separate later tasks? I recommend yes; retain the roadmap here so the first slice does not accidentally design away later capabilities.
   **Answer:** Yes, this first implementation should start app, observation, and presence. And leave the guidance files, skills, and app script stuff for later, but I want to plan both tasks right now because even though these are two separate tasks, I want them to be done one after the other. I just want them to be logically contained.

## Foundation discussion resumed in chat — 2026-10-16

The user truncated Round 1 to its answered first question: not enough foundational back-and-forth had happened before the questionnaire. Preserve that edit and continue conversationally; no new Q&A round yet.

Confirmed: two serial tasks planned jointly. Awareness/presence must work and be committed separately before capability detection/propagation. The second task is [mac-capabilities](../2026-10-16-mac-capabilities/mac-capabilities.md), with [its own planning home](../2026-10-16-mac-capabilities/brainstorm.md).

The user's immediate questions: Is detection a daemon with Accessibility enabled, and how would permission needs be explained? Most urgently, where should AGENTS.md/llms.txt-style guidance canonically live, and where should associated Agent Skills live (bundle resources or manifest)? App Intents should be ignored for now; AppleScript is useful. Can the same call-tools endpoint dispatch to AppleScript with compatible shapes, and can the definitions be recast as a generated skill as WebMCP is today?

Technical inspection for the discussion: basic foreground identity can use a per-user NSWorkspace helper without Accessibility permission; ordinary Apple Events use the distinct Automation permission. Native process packaging/permission attribution needs testing before a stable consent UX is promised. Current invocation path is `/rook/webmcp/call-tool`, body `{environment_id, tool_name, args}`. `service/api/webmcp/index.ts` invokes a browser-specific WebMcpGateway, so generic dispatch requires an explicit refactor, not merely registering a mac environment. `service/services/artifact/webmcp.ts` already renders saved raw definitions into SKILL.md with invocation examples, live-availability cautions, and error semantics.

At that point no convention had been approved. Candidate for discussion was `Contents/Resources/AgentCapabilities/` with `AGENTS.md`, `skills/<name>/SKILL.md`, and an optional future manifest pointer. Do not modify signed third-party bundles. AppleScript mapping is straightforward for scalar parameters but requires an explicit model for native object references, queries/properties, and non-JSON types; automatic universal conversion has not been proven. This adapter proposal is superseded by the user decision below.

## Chat decisions — Agent directory, identity, and explanatory AppleScript skills

- User chose `Agent`, not `AgentCapabilities`, for the bundle directory: `Contents/Resources/Agent/`. Guidance filename and full skill layout remain to be settled.
- User asked to check Old Rook's identity convention without inheriting its bad patterns. Read-only inspection of `/Users/johnberryman/projects/github/arcturus-labs/old-rook/ARCHITECTURE/mac-client.md` confirms `mac:<bundleId>` for the foreground application and `mac:<bundleId>/<context>` for richer contexts. Use the base bundle-ID convention here; contextual granularity is not yet decided. Do not import its dwell, Accessibility, execution bridge, or registration machinery.
- User explicitly replaced the AppleScript-to-call-tool adapter proposal: generate a skill explaining the actual scripting dictionary in agent-readable form; the agent calls AppleScript using its own tools. No native execution adapter, JSON tool-model conversion, or call-tool route refactor is needed for this direction.
- Consequences to discuss: Automation permissions apply to the actual executing agent host; Rook cannot promise centralized action gating, execution-result presence refresh, or live availability. Generated skills should document native object references and types rather than hide them. Reading definitions does not execute actions or grant approval.
- Both tasks remain in conversational brainstorming, and their execution plans remain unchanged templates.

## Chat agreement — faithful capability types and agent-owned execution

The user agreed with all three boundaries from the rebuttal: faithfully represent dictionary facts without embellishment; permissions belong to the agent execution host; agents need their own local tools to invoke AppleScript. They clarified that Rook need not learn whether execution succeeded. The agent can inspect app state itself; Rook remains deterministic and observation-driven, with no execution callback/presence-refresh mechanism added.

The user refined the representation: if the standard scripting dictionary is already agent-readable, publish it as-is as a distinct AppleScript capability rather than force it into an Agent Skill. Developer-authored Agent Skills and AGENTS.md are also used as-is, as different types. This supersedes the earlier assumption that AppleScript must always become a generated skill. Candidate type identifiers `applescript` and `agents_md` still need confirmation; an AppleScript dictionary means interface XML (`.sdef`), not executable AppleScript source. The second task's [own brainstorm](../2026-10-16-mac-capabilities/brainstorm.md) now records this foundation and the service/client implications.

The user feels the foundation is nailed down and authorizes a question round if needed. A short remaining round follows; execution plans stay unchanged until answers resolve the remaining scope and the user explicitly concludes brainstorming.

## Round 2 — Remaining delivery and representation decisions

Answer all questions inline. Mark unknowns explicitly; recommendations are not decisions. Questions 1–3 finish the awareness task boundary; 4–6 finish the capability task; 7 sets product acceptance for both. No repetition of settled execution/permission decisions is intended.

1. **Question — observer runtime and settings:** Can we ship a small per-user Swift background helper, started/stopped explicitly through repository scripts, with no menu-bar UI, launch-at-login, or native web-client wrapper in this first delivery? Suggested configuration is shared resolved Rook home/service port plus a documented observer refresh setting. Which minimum macOS version and CPU architectures must be supported, or may implementation target this Mac first and state that tested support accurately?
   **Answer:** Yep, that sounds good. Let's target this Mac for the time being, although I hope that you can make it generically so it'll work on any Mac, but maybe that's handicap the whatever you're creating to make that so.

2. **Question — observation scope/privacy:** Is the first delivery app-level only (bundle ID/display name; no window titles, paths, document contents, or Accessibility permission)? Which foreground apps should be excluded, if any? Suggested minimum: regular user-facing apps only, ignore the observer and lock/login UI, allow browser app presence to coexist with Chrome's page presence. Do you need a configurable allow/exclusion list now, or can it wait?
   **Answer:**This might be another good place to look at how Old Rook did it because I think it was skipping some of the obvious background garbage applications that a human would never look at, and obviously, skip rook applications as well.

3. **Question — awareness lifecycle:** Confirm immediate activation on focus change, current-app refresh every 60 seconds by default, startup/wake re-observation, no reporting while locked/asleep, service-owned TTL expiry only, and dropping failed reports without a stale retry queue. Is that sufficient, or do you need any different native behavior? These are existing web semantics adapted to a Mac, not Old Rook's dwell/reference-counting behavior.
   **Answer:**Yep, use the same behavior as in our Chrome observer and have the same environment variables for timing and stuff.If I remember correctly, we're only refreshing if that application is still in focus, because I think that's how we're doing with the websites.Yep, everything else you said makes sense.

4. **Question — exact publisher layout:** Can we standardize on `Contents/Resources/Agent/AGENTS.md` plus `Contents/Resources/Agent/skills/<skill-name>/SKILL.md` and supporting text files, with no manifest pointer or user-sidecar mechanism in this delivery? Should we additionally accept `Agent/llms.txt` as the existing `llms_txt` type, or use only AGENTS.md for native app guidance? Publisher files remain unmodified and missing artifacts never prevent app presence.
   **Answer:**Let's standardize on agents.md and skill.md and not do lmms.txt.

5. **Question — capability representation:** Shall we introduce separate `agents_md` and `applescript` types, retain existing `skill` for authored skills, and expose the raw dictionary as `dictionary.sdef` through returned filesystem paths and the current client's plaintext inspector? Recommendation: no generated skill by default; only a short deterministic format/usage wrapper if needed, not invented workflows. Would you prefer that wrapper or strictly raw dictionary files alone? Existing AGENTS.md/skills stay as authored either way.
   **Answer (recorded from the subsequent chat and approved examples):** Introduce separate `agents_md` and `applescript` capability types; retain `skill` for publisher-authored Agent Skills. Native discovery uses `Contents/Resources/Agent/agents.md` and the skills directory; do not probe llms.txt. Publisher-authored guidance and skill content stay as authored.

   The `applescript` capability materializes like WebMCP as a skill named `applescript`, containing **only `SKILL.md`**. It is a short deterministic index of all corresponding SDEF source paths and each file's declared suites, with suite descriptions taken faithfully from source when available. Tell the agent to open those files for commands, classes, properties, parameters, and return types. Do not reproduce dictionary bodies, enumerate commands/classes, add invented examples/workflows, or copy dictionaries to a synthetic `dictionary.sdef`. Preserve grouping by source file; nested-app dictionaries must be clearly attributed to their components rather than claimed as the parent's interface.

   Loose system/user scripts are not associated app capabilities. Do not indiscriminately index internal bundled `.applescript`/`.scpt` helpers as public capabilities. Explicitly published Agent Skill supporting files remain available as authored. No decompilation or script execution is needed for this index.

   The agent invokes AppleScript and inspects app state using its own host tools and Automation permissions. Rook needs no execution adapter, call-tool refactor, central approval gateway, or execution-success callback/presence refresh. App Intents and built-in MCP discovery are deferred.

   Evidence and exact approved shape: [capability brainstorm](../2026-10-16-mac-capabilities/brainstorm.md#example-iteration--simplified-sdef-index), [Photos generated example](../2026-10-16-mac-capabilities/examples/photos-generated/applescript/SKILL.md), [Xcode generated example](../2026-10-16-mac-capabilities/examples/xcode-generated/applescript/SKILL.md), and the [tested prototype generator](../2026-10-16-mac-capabilities/build-applescript-skill.py). Xcode demonstrates three files with distinct nested-app ownership. The generator passed seven tests; this is prototype evidence, not completion of the production observer/capability tasks.

6. **Question — dictionary completeness and discovery:** Notes' dictionary includes shared system definitions, so copying only its top-level XML is incomplete. May the observer use macOS dictionary extraction (for example a bounded `sdef` subprocess after verifying it does not launch/control the target), package resolved or safely bundled local definitions, and skip unsupported/unresolvable dictionaries rather than invent missing content? No network XML resolution, arbitrary include access, or AppleScript execution during discovery. I recommend deferring application-specific dictionary adapters and built-in MCP discovery; does that boundary fit?
   **Answer:** I don't know, let's discuss.

   **Orchestrator resolution after the approved pointer-only prototype:** The premise of this question is superseded: we are no longer copying, merging, or republishing complete dictionaries. Index source paths and directly declared suites, retain a short note/pointer for existing XML includes without resolving them, and let the agent consult source definitions. No `sdef` subprocess, arbitrary XML entity/include expansion, dependency archive, or network request is needed in this delivery. Unsupported dictionaries fail independently without suppressing app presence or other capabilities. Leave legacy non-SDEF dictionaries and app-specific adapters for later; they must not be advertised as supported.

   **QA consequence:** TextEdit is the plain-text editor the user was referring to, not Notes. Inspection found TextEdit.scriptSuite/TextEdit.scriptTerminology but no shipped `.sdef` in its bundle. It is not suitable for proving this SDEF-only discovery path without adding legacy extraction, which is out of scope. Use Finder/Notes as real dictionary examples and scope any text-file end-to-end proof so it genuinely uses discovered app capabilities rather than silently claiming TextEdit coverage.

7. **Question — acceptance evidence:** Suggested awareness proof: switch among Notes, Finder, and another regular app; observe stable `mac:<bundleId>` IDs in the existing client, refresh/expiry, restart/outage and lock/wake against an isolated service. Suggested capability proof: a disposable fixture app bundle with AGENTS.md and a multi-file skill, plus real Finder/Notes dictionaries; verify source fidelity, separate capability types, filesystem materialization, and client/agent readability. No scripted mutation of your Notes or other production app data. Is that enough, and do you want a narrated walkthrough after implementation (optional; otherwise recorded evidence)? New client rows/details should reuse current visual patterns; we will approve a small rendered mockup if layout changes are needed.
   **Answer:** For our QA, we need to make sure that we use something that's present on every Macintosh. Notes and Finder make sense.

We want to make sure that if we bring one of those applications into foreground, into focus, then we should be able to see it in the environment service and we should be able to see its capabilities. And we should be able to see its manifested AppleScript skill in the correct directory, and the agent should be able to use that skill to do something interesting.

For example, maybe a good end-to-end would be to use the just plain text application, whatever that's called. Is that notes? And it should write some file to disk in plain text, and then we should check that file is there. But I want different checks all along the way.

## Final agreement and execution authorization

The user accepted the pointer-index resolution of Question 6 and the QA adjustment to standard Finder/Notes with a disposable Finder-created filesystem artifact rather than expanding scope to TextEdit legacy dictionaries. They explicitly requested both execution plans, TDD throughout, and autonomous serial dispatch: complete awareness and commit/integrate it separately, then start capabilities immediately. No human-in-the-loop QA or walkthrough is needed. Automated independent product/agent QA is still required; denied OS permissions must be reported honestly, not bypassed or passed off as verified.

The observer must collect relevant findings in `capabilities-findings.md`; the capability worker starts by reading those findings (normally archived under `TASKS/COMPLETE/2026-10-16-mac-observer/`). The observer's final checklist reminds the orchestrator to dispatch capabilities as soon as awareness is done. Reversible implementation details are delegated; no additional questionnaire is required.

Final scope/tests/acceptance are the task-specific [observer TDD checklist](todos.md) and [capability TDD checklist](../2026-10-16-mac-capabilities/todos.md). Use native guidance `Agent/agents.md` and standard authored-skill entry `Agent/skills/<name>/SKILL.md`; the generated AppleScript index also remains SKILL.md. No new native UI, App Intents, built-in MCP, execution bridge, or legacy dictionary extraction.

Operational gate: main still contains pre-existing edits in `BACKLOG/agent-plugins.md` and `BACKLOG/environment-service.md`. Commit only this task's understood planning/prototype files; do not silently commit, stash, discard, or relocate unrelated work. Project policy blocks provisioning/dispatch until main is clean and committed. The tasks are approved, not running; record authorized resolution and actual worker/worktree/base SHA when available.
