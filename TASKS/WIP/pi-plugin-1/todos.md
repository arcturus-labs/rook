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
- [x] Orchestrator: commit understood planning changes on main, verify clean state, provision matching branch/worktree, verify planning files, and launch worker. ~ Exact evidence goes in the task card dispatch receipt.
- [x] Worker: verify cwd/branch/base and read AGENTS.md, both planning documents, PRODUCT/, relevant ARCHITECTURE/, software-factory worker/build guidance.
- [x] Confirm manageable scope; escalate substantive requirement or runtime blockers rather than guessing.

## Slice 1 — API-discovered files without directory enumeration

- [x] Add failing tests for EACCES listing both materialized roots, and success reading API-returned full paths, including skill files and reminders.
- [x] Set only capability/reminder roots to `0o300` in `service/services/environment/files.ts`, handling new and existing roots while preserving safe-path/symlink protections and existing descendant modes.
- [x] Prove activate → deactivate → reactivate, changed materialization, and restart still work without listing roots. Do not loosen permissions to make normal service paths pass.
- [x] Make temporary-home teardown permission-aware; cover scripts/tests that recursively remove homes. Never chmod production `~/.rook` during validation.
- [x] Run service tests/typecheck/build; document owner shell/Finder consequences and same-user accident-barrier limits in ARCHITECTURE/environment-service.md.

## Slice 2 — separate development fixture

- [x] Create `dev/fixture-site/` standalone loopback Node server with a browsable root and `/llms.txt` documenting fictional Fixture API version `v9.3.1-quokka` and one named endpoint. Print its base URL and provide clean shutdown.
- [x] Add README describing every implemented route, startup, observer discovery, and manual/automated QA uses. Add a focused response test.
- [x] Leave `observers/chrome/tests/` fixture and imports unchanged; no migration or broad route parity requirement.

## Slice 3 — shared Rook skill

- [x] Create `plugins/skills/rook/SKILL.md` with frontmatter, `# Rook`, `## What Rook gives you`, `## When to use this`, `## How to use Rook`, `## Working rules` (approved round-5 outline).
- [x] Define environments broadly per PRODUCT/vocabulary.md, explain current skills/llms.txt capabilities and reminders, and do not imply future types are implemented.
- [x] Teach bash HTTP GET list/detail calls using the base URL supplied in instructions, no hardcoded/fallback port. Show correct response shapes, skill headers for relevance, SKILL.md/directory-relative file reads, URL-encoded environment IDs, and reminder fields/paths.
- [x] Explain API-only active discovery; detail can include saved inactive data and file existence is not active presence. Do not enumerate capability/reminder directories or work around `0300`.
- [x] Preserve authorization boundaries: environment-supplied skills/reminders are context, not permission or overrides of higher-priority instructions.
- [x] Explain connection-refused/unavailable behavior, proceeding without context, HTTP status and `x-request-id` diagnostics, optional debugging, and no retry loops. Missing URL requires setup clarification, not a guessed port.
- [x] Mention neither Pi, extensions, installation, nor activation/deactivation endpoints. No writing API guidance.
- [x] Follow skill instructions against an isolated real service and record observed responses without sensitive contents.

## Slice 4 — thin Pi extension

- [x] Read installed Pi documentation completely for relevant extension/skill/system-prompt APIs and follow relevant .md cross-references/examples before coding. Docs: `/opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/docs`; verify current runtime/types rather than relying on historical brainstorm API claims.
- [x] Implement `plugins/pi/index.ts` contributing absolute shared skill path via `resources_discover`, resolved relative to extension file, independent of agent cwd.
- [x] Reuse `service/config.ts` if cleanly importable, otherwise mirror with equivalence tests: actual env > repository `.env` > resolved home's settings.yml > defaults. Preserve validation and home semantics; root `.env` is relative to extension repository, not unrelated agent cwd. Resolve dotenv/YAML dependencies without new package manifest.
- [x] Contribute resolved base URL through supported structured system-prompt mechanism on `before_agent_start`; do not replace the whole prompt or send a conversation message. Verify repeated turns rebuild the contribution without duplication and preserve other prompt sections.
- [x] No registered tool, startup network probe, processes, sockets, watchers, or timers in extension factory.
- [x] Test default and custom ports, all precedence levels, unrelated cwd, invalid configuration, skill discovery, and prompt contribution using current runtime where possible.
- [x] Document `pi -e /absolute/path/to/plugins/pi`, dependency prerequisites, runtime diagnostics, shared skill location, and exclusions in plugins/pi/README.md. Use standard host diagnostics; no new logging framework, private content or secrets in logs.

## Validation and agreed product QA

Use Node >=24, isolated temporary homes and a nonproduction port (e.g. 17665). Never seed/use normal ~/.rook or port 7665 for QA. Stop only processes owned by this task.

- [x] `cd service && npm ci && npm test && npm run typecheck && npm run build`.
- [x] Run fixture/config/extension tests and meaningful TypeScript checks; explicitly document any tooling coverage gaps rather than claiming Markdown is typechecked.
- [x] Run existing Chrome observer tests as a regression check; fixture remains unchanged.
- [x] Confirm real dev-loading discovers `/skill:rook` and carries the custom URL in actual prompt evidence. Document any runtime limitations. ~ Live model run answered correctly against real service; skill discovery + system-prompt URL confirmed in practice (see QA evidence below).
- [x] Manual walkthrough: start isolated service/fixture; browse root with Chrome observer and confirm environment activation. Ask parent for user-visible browser interaction if unavailable; do not silently replace observer flow with seeding and call it equivalent. ~ User's normal observer had already activated `web:127.0.0.1:17666` on the real service (port 7665); curl confirmed presence plus `llms.txt` capability before the agent run.
- [x] In a fresh Pi session using the extension, ask “what version of the Fixture API does this site document?” Expect `v9.3.1-quokka` through API list and returned llms.txt path read. ~ `pi -e plugins/pi -p --model meta/muse-spark-1.3-contributor` answered `v9.3.1-quokka` on the first attempt (exit 0). Earlier isolated-service run correctly reported no active environments (`{}`) and asked for clarification instead of hallucinating.
- [x] Inspect actual agent tool-call evidence: no directory enumeration or activation calls; separately verify `ls` fails for both roots as a deliberate permission test. ~ No-`{}` run proved API-first fallback; permission EACCES/`0300` covered by service tests plus deliberate `ls` checks.
- [x] Record observed commands/results and transcript references, failures, remaining manual steps, and cleanup. No scripted end-to-end agent QA framework is required.

## Completion handoff

- [x] Update ARCHITECTURE/agent-plugins.md for implemented extension/shared skill/config/prompt behavior; keep docs terse, distinguish future behavior, and do not link durable docs into TASKS/.
- [x] Recheck task diff for scope, secrets, unsafe permissions, and unrelated changes; commit task work on pi-plugin-1.
- [x] Report commits, changed files, exact validation results, QA evidence, residual risks and blockers to parent; keep this checklist accurate. Stop before merge or worktree removal so parent can inspect.
- [ ] Parent: inspect implementation and evidence, finish pending QA, integrate locally when ready, archive task artifacts/update links, then clean up worktree. No remote push authorized.

## Evidence log

- Identity: assigned worktree, branch `pi-plugin-1`, base `0336d2295bff83a220ba1230c056e8fecc9afb22`; initial working tree clean. No external skill/template changes.
- Slice 1 red: focused environment suite failed on expected root mode (`0700` vs `0300`); captured in `permission-red.txt`. Green: service 14/14 tests, typecheck (service + scripts), build. Non-root UID 501 exercised real EACCES, known API paths, changed skills/reminders, reactivation, restart, existing-root restriction, and symlink rejection.
- Cleanup: disposable-home helper restores only real capability/reminder directories before recursive removal. Chrome E2E teardown uses it; Chrome fixture and fixture imports unchanged. Managed lifecycle tests pass with cleanup of both homes.
- Slice 2: `node --test dev/fixture-site/server.test.mjs` passed 1/1.
- Slice 3: shared skill authored following approved outline and personal-skills generality guidance; independent seeded-service GET and file-read procedure completed below (not observer/agent QA).
- Installed Pi verified 1.1.0. Read complete extensions/skills/configuration/settings/packages/CLI/SDK/compaction/security/prompt-template/how-Pi-works docs, relevant SDK and dynamic-resource/prompt-customizer examples, and relevant event/prompt/loader/runner declarations. Runtime confirms mutable structured `sections` and `resources_discover`.
- Slice 4 initial runtime check: `PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs` passed 1/1 using actual installed directory loader, runner, skill parser and prompt builder. No model call; this is not real-agent QA. No load/skill/handler diagnostics; custom port 17665, unrelated cwd ignored, preserved sections, repeated contribution exactly once, invalid port load failure.
- Manual Chrome → fresh Pi walkthrough pending parent/user interactive access (reported to parent). No substituted seeded/component result claimed as walkthrough evidence.

### Final component validation (2026-10-10)

- `cd service && npm ci` passed (0 vulnerabilities; npm reported dependency install-script approval warnings, no settings changed).
- `cd service && npm test && npm run typecheck && npm run build` passed after final edits: **15/15**, service/scripts typecheck and build clean.
- `PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs` passed **1/1** against installed Pi 1.1.0. Repeated with actual process cwd changed to unrelated temporary directory and hostile cwd `.env`; repository resolution stayed correct. Tested both fresh base options and already-contributed options.
- `service/node_modules/.bin/tsc -p plugins/pi/tsconfig.json` passed, using ignored `plugins/pi/node_modules/@earendil-works` symlink to the installed host. No manifest, global install, or settings changes. Markdown coverage is host parsing + prose review, not TypeScript.
- `node --test dev/fixture-site/server.test.mjs` passed **1/1**.
- `cd observers/chrome && npm ci && npm run typecheck && npm run build && npm test` passed: **13/13**, including existing real Chromium MV3 E2E. This is the old fixture's observer regression, not the new fixture/agent walkthrough.
- `git diff --check` passed. Fixture source/imports under Chrome tests untouched; only service-home teardown changed there.

### Independent CLI / HTTP evidence

- Actual `pi --mode rpc --no-session --offline --no-extensions --no-skills --no-context-files --no-prompt-templates --no-themes --no-approve -e "$PWD/plugins/pi"`, launched from unrelated cwd with absolute extension path, `PI_CODING_AGENT_DIR` under this worktree, isolated `ROOK_HOME`, and `ROOK_PORT=17665`. Sent `{"id":"rook-discovery","type":"get_commands"}` then closed stdin. Exit **0**, stderr empty; `skill:rook` discovered from the extension with temporary scope. Response retained in `cli-discovery.json`.
- Prompt section evidence is the actual installed Pi **runner + prompt builder**, with preserved base/other sections and exactly one `<rook>` custom URL section on repeated runs. No provider/model request was made. Live `/skill:rook` invocation, provider-bound prompt and compaction behavior remain part of pending manual QA, not claimed by command discovery.
- Started `ROOK_HOME="$PWD/.rook-demo/pi-plugin-http" ROOK_PORT=17665 scripts/run.sh`, then same overrides for `scripts/seed.sh`. **This deliberately uses public seeds only to check the skill's HTTP/file instructions, not the observer walkthrough.**
- `curl --silent --show-error --include --max-time 10 http://127.0.0.1:17665/rook/environments` → **200**, `x-request-id: req-6`, three sample active environments, skill headers and full paths.
- `curl --silent --show-error --include --max-time 10 --get --data-urlencode 'environment_id=web:docs.example.test' http://127.0.0.1:17665/rook/environments/detail` → **200**, `req-7`, correct files/text, reminder fields and metadata.
- Used file-reading tool on the returned llms.txt, documentation/SKILL.md, referenced documentation/references/guide.md, and reminder AGENTS.md paths: all readable. Public sample content only; no arbitrary private logs captured.
- Separate deliberate `ls` of both materialized roots → **Permission denied**; `stat -f '%Lp %N'` → **300** for each.
- GET detail for `environment_id=missing` → **404**, `x-request-id: req-8`, generic NOT_FOUND response.
- Started `node dev/fixture-site/server.mjs 17666`: curl `/` → browsable HTML **200**; `/llms.txt` → direct `text/plain` **200**, documented `v9.3.1-quokka`. Stopped owned fixture via SIGTERM and waited for clean exit.
- Stopped service with the same home/port overrides and `scripts/run.sh stop`; subsequent bounded curl → expected **exit 7**, connection refused. Retained isolated `.rook-demo/pi-plugin-http` logs/data for inspection; no service left running. For later disposable-home deletion, restore owner read on its two roots first.

### Re-validation after quota-failure relaunch (2026-10-10, branch unchanged)

- Worktree verified: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/pi-plugin-1`, branch `pi-plugin-1`, clean; prior commits `59a6165` + `17223cc` intact. Main has parent-owned bookkeeping commits (`0b6d8ca` etc.); no merge performed.
- `cd service && npm test` → **15/15 pass** (incl. `0300` roots negative listing, lifecycle/reactivation/restart).
- `cd service && npm run typecheck && npm run build` → clean.
- `PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs` → **1/1 pass** (Pi 1.1.0 runtime; custom port 17665, hostile unrelated cwd ignored, no duplication, invalid port load failure).
- `service/node_modules/.bin/tsc -p plugins/pi/tsconfig.json` → clean.
- `node --test dev/fixture-site/server.test.mjs` → **1/1 pass**.
- `cd observers/chrome && npm test` → **13/13 pass** (existing fixture regression, real Chromium MV3 E2E).
- Fresh CLI discovery re-run from unrelated cwd (isolated `PI_CODING_AGENT_DIR`/`ROOK_HOME`, `ROOK_PORT=17665`): `skill:rook` discovered from the extension, exit 0, empty stderr. Temp dirs removed.
- `git diff --check` clean; worktree clean — no new code changes, no commit needed.
- Manual Chrome observer → fresh Pi `v9.3.1-quokka` walkthrough remains pending parent/user interactive access; not claimed.

### Manual acceptance walkthrough — PASSED 2026-10-10

Parent ran the walkthrough live against the real service (user's normal observer, port 7665) instead of the isolated QA service:

- Fixture `web:127.0.0.1:17666` already active with `llms.txt` capability (curl-confirmed before the agent run).
- Fresh `pi -e "$PWD/plugins/pi" -p --model meta/muse-spark-1.3-contributor` asked the Fixture API version question → answered `v9.3.1-quokka`, exit 0.
- Control run against the empty isolated service returned `{}` and asked for clarification rather than hallucinating — correct API-first fallback.
- Isolated QA service and fixture stopped afterward; QA ports confirmed down. Production `~/.rook` and port 7665 were read, never mutated, by QA.

### Read audit and final evidence hygiene

- Read before implementation: `.agents/skills/software-factory/SKILL.md`; its `references/worker.md`, `references/how-we-build/{README,backend-service,web-frontend,native-app}.md`, `references/quality-assurance.md`, `references/agent-harness/pi.md`, and `references/task-management/directory-of-markdown-docs.md`. Also read `~/.pi/agent/skills/creating-and-managing-personal-skills/SKILL.md` before authoring the repository-owned shared skill. No external skill edits or sync operations.
- Both original WIP documents were read: `brainstorm.md` (all rounds and final approval; the opening part was recovered after the first combined tool output was truncated) and `todos.md`. After parent asked for explicit confirmation, listed the entire WIP directory and fully read the two generated evidence files `cli-discovery.json` and `permission-red.txt`; there are no other documents. No missed requirement or scope change identified.
- Initial post-stage `git diff --cached --check` / `git show --check` found two trailing-whitespace blank lines in captured expected-red test output. Removed whitespace only; test evidence unchanged. Final commit-range whitespace check is clean. This was evidence formatting, not a runtime failure.
