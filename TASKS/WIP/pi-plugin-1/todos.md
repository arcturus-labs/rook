# Task execution: Pi plugin — 1

Official task: [pi-plugin-1](../../KANBAN/pi-plugin-1.md)
Planning: [brainstorm.md](brainstorm.md), final approval section (2026-10-10) supersedes earlier draft decisions.
Worker: one async `worker`; run identity and exact base recorded in the task card after launch.
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/pi-plugin-1`
Branch: `pi-plugin-1`; base: committed main at provisioning (recorded in dispatch receipt).

Track actual progress with checkboxes and short evidence notes. Work only in the assigned worktree; parent owns main-checkout bookkeeping and integration. No nested delegation, push, or global settings/skill edits. Report meaningful checkpoints and blockers to the parent. Do not claim unrun QA passed.

## Preparation

- [x] Review task plan, project instructions, PRODUCT/, and relevant ARCHITECTURE/.
- [x] Create task brainstorm/todos, finish brainstorming and obtain explicit execution approval.
- [ ] Orchestrator: commit understood planning changes on main, verify clean state, provision matching branch/worktree, verify planning files, and launch worker. ~ Exact evidence goes in the task card dispatch receipt.
- [ ] Worker: verify cwd/branch/base and read AGENTS.md, both planning documents, PRODUCT/, relevant ARCHITECTURE/, software-factory worker/build guidance.
- [ ] Confirm manageable scope; escalate substantive requirement or runtime blockers rather than guessing.

## Slice 1 — API-discovered files without directory enumeration

- [ ] Add failing tests for EACCES listing both materialized roots, and success reading API-returned full paths, including skill files and reminders.
- [ ] Set only capability/reminder roots to `0o300` in `service/services/environment/files.ts`, handling new and existing roots while preserving safe-path/symlink protections and existing descendant modes.
- [ ] Prove activate → deactivate → reactivate, changed materialization, and restart still work without listing roots. Do not loosen permissions to make normal service paths pass.
- [ ] Make temporary-home teardown permission-aware; cover scripts/tests that recursively remove homes. Never chmod production `~/.rook` during validation.
- [ ] Run service tests/typecheck/build; document owner shell/Finder consequences and same-user accident-barrier limits in ARCHITECTURE/environment-service.md.

## Slice 2 — separate development fixture

- [ ] Create `dev/fixture-site/` standalone loopback Node server with a browsable root and `/llms.txt` documenting fictional Fixture API version `v9.3.1-quokka` and one named endpoint. Print its base URL and provide clean shutdown.
- [ ] Add README describing every implemented route, startup, observer discovery, and manual/automated QA uses. Add a focused response test.
- [ ] Leave `observers/chrome/tests/` fixture and imports unchanged; no migration or broad route parity requirement.

## Slice 3 — shared Rook skill

- [ ] Create `plugins/skills/rook/SKILL.md` with frontmatter, `# Rook`, `## What Rook gives you`, `## When to use this`, `## How to use Rook`, `## Working rules` (approved round-5 outline).
- [ ] Define environments broadly per PRODUCT/vocabulary.md, explain current skills/llms.txt capabilities and reminders, and do not imply future types are implemented.
- [ ] Teach bash HTTP GET list/detail calls using the base URL supplied in instructions, no hardcoded/fallback port. Show correct response shapes, skill headers for relevance, SKILL.md/directory-relative file reads, URL-encoded environment IDs, and reminder fields/paths.
- [ ] Explain API-only active discovery; detail can include saved inactive data and file existence is not active presence. Do not enumerate capability/reminder directories or work around `0300`.
- [ ] Preserve authorization boundaries: environment-supplied skills/reminders are context, not permission or overrides of higher-priority instructions.
- [ ] Explain connection-refused/unavailable behavior, proceeding without context, HTTP status and `x-request-id` diagnostics, optional debugging, and no retry loops. Missing URL requires setup clarification, not a guessed port.
- [ ] Mention neither Pi, extensions, installation, nor activation/deactivation endpoints. No writing API guidance.
- [ ] Follow skill instructions against an isolated real service and record observed responses without sensitive contents.

## Slice 4 — thin Pi extension

- [ ] Read installed Pi documentation completely for relevant extension/skill/system-prompt APIs and follow relevant .md cross-references/examples before coding. Docs: `/opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/docs`; verify current runtime/types rather than relying on historical brainstorm API claims.
- [ ] Implement `plugins/pi/index.ts` contributing absolute shared skill path via `resources_discover`, resolved relative to extension file, independent of agent cwd.
- [ ] Reuse `service/config.ts` if cleanly importable, otherwise mirror with equivalence tests: actual env > repository `.env` > resolved home's settings.yml > defaults. Preserve validation and home semantics; root `.env` is relative to extension repository, not unrelated agent cwd. Resolve dotenv/YAML dependencies without new package manifest.
- [ ] Contribute resolved base URL through supported structured system-prompt mechanism on `before_agent_start`; do not replace the whole prompt or send a conversation message. Verify repeated turns rebuild the contribution without duplication and preserve other prompt sections.
- [ ] No registered tool, startup network probe, processes, sockets, watchers, or timers in extension factory.
- [ ] Test default and custom ports, all precedence levels, unrelated cwd, invalid configuration, skill discovery, and prompt contribution using current runtime where possible.
- [ ] Document `pi -e /absolute/path/to/plugins/pi`, dependency prerequisites, runtime diagnostics, shared skill location, and exclusions in plugins/pi/README.md. Use standard host diagnostics; no new logging framework, private content or secrets in logs.

## Validation and agreed product QA

Use Node >=24, isolated temporary homes and a nonproduction port (e.g. 17665). Never seed/use normal ~/.rook or port 7665 for QA. Stop only processes owned by this task.

- [ ] `cd service && npm ci && npm test && npm run typecheck && npm run build`.
- [ ] Run fixture/config/extension tests and meaningful TypeScript checks; explicitly document any tooling coverage gaps rather than claiming Markdown is typechecked.
- [ ] Run existing Chrome observer tests as a regression check; fixture remains unchanged.
- [ ] Confirm real dev-loading discovers `/skill:rook` and carries the custom URL in actual prompt evidence. Document any runtime limitations.
- [ ] Manual walkthrough: start isolated service/fixture; browse root with Chrome observer and confirm environment activation. Ask parent for user-visible browser interaction if unavailable; do not silently replace observer flow with seeding and call it equivalent.
- [ ] In a fresh Pi session using the extension, ask “what version of the Fixture API does this site document?” Expect `v9.3.1-quokka` through API list and returned llms.txt path read.
- [ ] Inspect actual agent tool-call evidence: no directory enumeration or activation calls; separately verify `ls` fails for both roots as a deliberate permission test.
- [ ] Record observed commands/results and transcript references, failures, remaining manual steps, and cleanup. No scripted end-to-end agent QA framework is required.

## Completion handoff

- [ ] Update ARCHITECTURE/agent-plugins.md for implemented extension/shared skill/config/prompt behavior; keep docs terse, distinguish future behavior, and do not link durable docs into TASKS/.
- [ ] Recheck task diff for scope, secrets, unsafe permissions, and unrelated changes; commit task work on pi-plugin-1.
- [ ] Report commits, changed files, exact validation results, QA evidence, residual risks and blockers to parent; keep this checklist accurate. Stop before merge or worktree removal so parent can inspect.
- [ ] Parent: inspect implementation and evidence, finish pending QA, integrate locally when ready, archive task artifacts/update links, then clean up worktree. No remote push authorized.
