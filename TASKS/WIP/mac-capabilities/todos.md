# Task execution: Mac capabilities — publisher guidance, skills, and AppleScript index

Official task: [mac-capabilities](../../KANBAN/mac-capabilities.md)
Planning directory: `TASKS/WIP/mac-capabilities/`
Worker/session: not assigned; serial successor to mac-observer
Worktree: `.worktrees/mac-capabilities` (orchestrator provisions after awareness integration)
Branch: `mac-capabilities` (not yet created)
Base commit: record after awareness is working and separately committed/integrated

User authorized autonomous serial execution with test-driven development and automated QA; no human walkthrough/QA gate. Scope is settled by the final brainstorm, Question 5 answer, and simplified generated Photos/Xcode examples, not superseded adapter/command-enumeration proposals. Update checkboxes with actual evidence.

## Checklist

- [ ] **Read the Mac observer's capability findings first:** `TASKS/COMPLETE/mac-observer/capabilities-findings.md`, or `TASKS/WIP/mac-observer/capabilities-findings.md` before archival. Read its outcome and integrated SHA too. Use relevant evidence; explicitly note if no findings apply. Missing handoff requires orchestrator reconciliation, not guessing about the predecessor's implementation.
- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator inspected artifact handlers, materialization, API/client type dispatch, WebMCP renderer, and the real SDEF prototype.
- [x] Create TASKS/WIP/mac-capabilities/brainstorm.md and TASKS/WIP/mac-capabilities/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User approved simplified pointer/suite index and serial autonomous implementation.
- [ ] Review all task WIP documents (worker), including approved `examples/photos-generated/applescript/SKILL.md`, Xcode example, prototype generator/tests, and final shared Question 5 (in archived mac-observer brainstorm after predecessor completion).
- [ ] Before worker launch: verify clean, committed main including integrated awareness; create matching branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or implement from main (worker).
- [ ] Confirm agreed scope is manageable. Work in serial component slices with tests/gates between observer discovery, service handling, and existing-client rendering; one writer in this task's worktree. Escalate only genuine product/security decisions.

### 1. TDD: publisher guidance and authored skills

- [ ] Add failing fixture-bundle tests before implementing independent discovery modules: `Contents/Resources/Agent/agents.md`, `Contents/Resources/Agent/skills/<name>/SKILL.md`, and supporting text files. Do not probe native llms.txt, manifest pointers, user sidecars, App Intents, or MCP endpoints.
- [ ] Preserve authored text and file layout; reuse existing Agent Skills name/frontmatter validation. The canonical Agent Skills entry stays `SKILL.md`, matching the existing service/spec; native guidance is lowercase `agents.md` as requested. Do not silently rewrite publisher content.
- [ ] Isolate absent/unreadable/invalid/oversized artifacts so one failure never suppresses others or base app presence. Add tests first for path traversal, symlink escape, invalid UTF-8/binary files, name disagreement, collision, size/entry bounds, and the service activation body limit.
- [ ] Attach artifacts to the observed `mac:<bundleId>` and preserve normal focused observation semantics. No capability result may act as an execution grant or replay stale presence after focus changes. Never modify installed signed app bundles.

### 2. TDD: AppleScript discovery and deterministic skill rendering

- [ ] First write tests for multiple SDEFs, sorted source paths, suite names/descriptions including absent descriptions, nested app paths, includes, malformed/oversized dictionaries, inaccessible paths, XML entity rejection, source escaping, and no command/class listing.
- [ ] Implement a bounded read-only scan of the observed bundle for `.sdef` files without executing scripts, launching apps, decompiling `.scpt`, following unsafe symlinks, or resolving external XML entities/XInclude/network resources.
- [ ] Preserve per-file grouping and nested component attribution: Xcode, Simulator, and Instruments must not be conflated into one scripting interface. Use actual local paths as pointers; expose no private document contents. Legacy `.scriptSuite`/`.scriptTerminology` extraction is deferred, so TextEdit must not falsely advertise a discovered SDEF.
- [ ] Define an `applescript` raw capability payload carrying validated source paths and declared suite metadata. Persist the discovered facts, not a hand-maintained generated skill; implement a deterministic service renderer/materialization like WebMCP.
- [ ] Render exactly one `applescript/SKILL.md`, with `name: applescript`, application/environment identity, all corresponding SDEF paths, their declared suites and source-provided suite descriptions, and a direction to open files for commands/classes/properties/arguments/results. Keep the approved simple index; no command/class enumeration, counts, copied dictionaries, invented workflows, or sample execution recipes.
- [ ] Preserve include references only as needed to disclose unresolved dependencies. Do not fetch/copy shared definitions; the agent can inspect originals. Explain local-path availability and that metadata is untrusted reference data, not execution authorization.
- [ ] Exclude loose system/user scripts and incidental internal bundled `.applescript`/`.scpt` helpers. Scripts explicitly published as authored skill supporting files are handled only by the skill module.

### 3. TDD: service capability types, storage, and API

- [ ] Add failing service tests first for new `agents_md` and `applescript` capabilities across validation, activation, replacement/provenance, saved detail, active list, persistence/restart, and secure filesystem materialization. Retain existing `skill`, `llms_txt`, and `webmcp` behavior.
- [ ] Implement capability handlers through existing artifact seams, not a parallel datastore. Materialize guidance unchanged and AppleScript as only SKILL.md; return names/paths/headers/raw detail appropriate to each type.
- [ ] Test deterministic output, malformed payload rejection, length/body bounds, source-path escaping, generated-name collision handling, materialization path safety/symlinks, private/public separation, and no content leakage in logs.
- [ ] Preserve current omitted-artifact retention/replacement semantics; do not invent an observer-specific clearing API, approval model, or deactivation route. Cover empty/unavailable dictionaries explicitly without claiming live support.
- [ ] No changes to WebMCP call-tool transport/gateway or native execution adapter. Agent execution and Automation permission remain host-owned; Rook needs no action-result callback or automatic presence refresh.

### 4. TDD: existing web-client presentation

- [ ] Write failing client/API/rendering tests for the new capability types before implementing rows/details. Reuse current chip, skill-header, plaintext/file accordion patterns; keep publisher guidance and generated AppleScript distinct from authored skills.
- [ ] Render `agents.md` faithfully and show the generated AppleScript skill/header/path in list/detail. Extend exhaustive unions, routing, diagnostics, and degraded/unknown payload handling as needed, preserving existing capability views.
- [ ] Reuse established layout with no new UI concept or human mockup approval gate; capture browser output/screenshots for automated visual review. Test semantic role/name selectors, plaintext safety, polling/outage/recovery, and unchanged no-capability environments.

### 5. Automated checks and independent end-to-end evidence

- [ ] Document red → green → refactor evidence for each slice. Run native discovery/renderer tests/build and prototype tests where retained. Run service `npm test`, `npm run typecheck`, `npm run build`; client typecheck/build and relevant Playwright/QA tests under Node >=24.
- [ ] Use a temporary home and free nonproduction port. Run actual observer + service and real browser client, not just manually injected API payloads. Never seed/use ~/.rook or port 7665.
- [ ] Focus Finder and Notes, confirm actual focus and corresponding API environments; verify discovered dictionaries, suites, list/detail types, returned generated SKILL.md paths, and exact materialized contents. These apps are the standard-Mac examples; Xcode/Photos prototype examples are additional evidence, not installation prerequisites.
- [ ] Use a disposable app fixture for `Agent/agents.md` and a multi-file authored skill; prove each independently survives discovery → activation → storage → filesystem → client without altering a real app bundle. Verify invalid siblings do not suppress valid artifacts or app presence.
- [ ] Launch a fresh real locally executing agent with the normal Rook integration, no dictionary contents/answers planted in its prompt. Have it discover the observed Finder environment, read the returned AppleScript skill, then consult the referenced SDEF and create a uniquely named disposable folder/file in a temporary QA directory through Finder's scripting interface. Verify the native operation and disk artifact independently, with checkpoints for API discovery, skill read, dictionary consultation, and execution result. Notes verification can remain read-only; never mutate personal notes or arbitrary existing files.
- [ ] No human QA is required. If agent Automation permission is denied/unavailable, record that exact boundary and continue all non-execution checks; do not bypass TCC, silently substitute shell file creation, or claim the end-to-end write passed. Escalate an actual unavailable permission as evidence, not an invitation to weaken acceptance.
- [ ] Verify saved detail after app/service/observer restart and source-path disappearance/update caveats; no action replay. Restore focus where practical; stop owned helper/service/agent resources and remove only owned disposable artifacts.

### 6. Documentation and integration

- [ ] Update terse PRODUCT/ and ARCHITECTURE/ docs to describe actual native types, canonical Agent layout, bundle identity, discovery bounds, source attribution, generated index, local references, no native llms.txt/App Intents/legacy extraction, and agent-owned execution permissions.
- [ ] Update native setup and root script/QA command index with reproducible build/run/configuration/diagnostics. Do not link durable architecture/product docs into temporary TASKS artifacts.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation in the worktree.
- [ ] Commit capability implementation/evidence separately from awareness; record outcome.md with SHA, exact test commands, red/green evidence, real product/agent QA checkpoints, caveats and reproducible walkthrough commands (no human walkthrough gate).
- [ ] Record outcome/evidence and task state visibly in main through the bookkeeping handoff; do not race main/source edits. Merge locally when ready; no remote push/publication.
- [ ] Archive task card/planning/prototypes/examples/outcome under `TASKS/COMPLETE/mac-capabilities/`, fix moved links, and clean up the owned worktree/branch after merged-ancestry/clean-state/process checks.

## Prerequisite gate

Start only after mac-observer is working, independently committed/integrated, its capabilities findings are accessible, and main is clean. The orchestrator has standing user authorization to launch immediately at that point; no further human planning or QA approval is needed.
