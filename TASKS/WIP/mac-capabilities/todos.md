# Task execution: Mac capabilities — publisher guidance, skills, and AppleScript index

Official task: [mac-capabilities](../../KANBAN/mac-capabilities.md)
Planning directory: `TASKS/WIP/mac-capabilities/`
Worker/session: service contract → native discovery + existing client → integration/product/agent QA → fresh review; parent provisions each isolated tree.
Worktrees/branches: `mac-capabilities-service`, `mac-capabilities-discovery`, `mac-capabilities-client`, `mac-capabilities`, under `.worktrees/`.
Prerequisite integrated awareness: `369fe6b`, ancestry `97195e9`; archived findings/outcome available. Clean provisioning base `5f06306`. Service implementation `112e68e`, handoff tip `4e5c976`; completed 70/70 tests/typecheck/build before usage cap. Discovery/client made scoped partial progress with uncommitted changes and no handoffs. All three Codex runs failed terminally on usage cap; no active Codex work. Fallback workflow `f2d08b67-e33a-4d5e-a196-83ddf0c63d24` finished all three: service route fix `1cd2880` (71/71), native discovery `2076a83` (Swift 30/30, real Finder/Notes read-only), client `68d4d63` (20/21 pre-fix; only service-owned 404). Parent merged everything into integration tip `81551b1` with reconciled checklists/handoffs. Component owners idle/terminal. Integration/QA running via workflow `97f240bb-6d88-4234-bbc7-4bde55e06dcf`, child `mac-capabilities-integration`, Sonnet 5.5 medium; QA writes only harness/task evidence/docs. Next trigger: integration progress/QA/agent-execution attention, then fresh review, local merge/archive and task close.

User authorized autonomous serial execution with test-driven development and automated QA; no human walkthrough/QA gate. Scope is settled by the final brainstorm, Question 5 answer, and simplified generated Photos/Xcode examples, not superseded adapter/command-enumeration proposals. Update checkboxes with actual evidence **as each item completes in the same work interval**, not at handoff. Each worker may edit its own worktree `todos.md` plus its owned handoff. Send item/evidence progress deltas for parent to promptly mirror into main; final owned-box audit is additional. Never check incomplete/mixed-owner acceptance merely to finish.

## Ownership and gates

Classification: **multi-seam**: service payload/materialization, native read-only discovery, and existing client type rendering are independently testable contracts. Partition exclusive owners; integration owner does not rewrite component behavior.

| Owner | Isolated cwd/branch | Exclusive product writes | Gate/handoff |
| --- | --- | --- | --- |
| Service | `.worktrees/mac-capabilities-service` | `service/` capability validation/handlers/types/tests; no WebMCP execution changes | Committed raw payload/API/rendering contract in `service-handoff.md`, red/green/full checks |
| Discovery | `.worktrees/mac-capabilities-discovery` | `observers/mac/` native discovery/transport/tests/README | Consume service contract; committed native tests/build/fixture handoff in `discovery-handoff.md` |
| Client | `.worktrees/mac-capabilities-client` | `client/` type/rendering/tests | Consume service API contract; committed rendering tests/typecheck/build in `client-handoff.md` |
| Integration/QA | `.worktrees/mac-capabilities` | QA harness/task evidence/PRODUCT/ARCHITECTURE/scripts command index only | Real observer/service/browser + parent-launched fresh-agent execution evidence, merged checks and outcome; route defects to owners |
| Review | Integrated tree, read-only | No project writes | Fresh review of exact diff/evidence |

All workers can update their own task checklist and owned handoff as work completes; parent owns main-visible reconciliation, final local merge/archive/cleanup. Native and client may run independently only after service contract is committed. No nested delegation, production homes/ports/data, installed app modifications, remote push/publication. Models: fallback currently active `claude-bridge/claude-sonnet-5-5:medium` after Codex usage-cap failures, async native protocol, preserve partial work; prior Codex owners terminated by provider. Return to gpt-6.1-sol medium only after quota recovery and clean handoff/ownership.

## Component boundary decisions

- Native owner may add pinned Yams Swift dependency (commit resolved lock) to parse publisher frontmatter compatibly rather than inventing a YAML subset; reject duplicate keys/aliases/malformed data with bounded parser inputs/depth and matching name tests. Dependency setup failure is an infrastructure blocker, not permission to narrow grammar silently.
- Publisher-authored `applescript` skill takes precedence over a generated index in the same observation. Send base current presence independently. Isolate conflict-prone generated/authored `applescript` reports from unrelated valid artifacts so retained cross-type collision cannot suppress valid siblings. No clearing saved content, retry/replay or history; every first artifact send must revalidate current focus/lifecycle and honor bounded request/count/time budgets. Document retained-collision caveats.

## Active component checkpoint

Client real-server QA found native detail direct links/reloads 404 because service SPA fallback omits `agents.md`/`applescript` route names. Client retains ownership and does not mask via mocks or edit service. Service owner resumed as `28b88579-2c2d-41d1-82b7-435d777790d9` for narrow allowlist regression/fix/full checks; parent integrates committed fix only after client writer checkpoints/exits, then resumes browser QA. Native discovery continues independently.

## Standing scope decisions (mirror of brainstorm, user-approved 2026-10-16)

- Generated AppleScript SKILL.md includes terse Foreground-and-focus primer (service `078f04d`); keep concise on any renderer change.
- Focus-sensitive final QA is user-owned (Finder → confirm, Notes → confirm); workers own all non-focus QA and must not claim focus timing evidence gathered while the user is active.
- Fix or explicitly disposition the `/private`-path discovery defect before acceptance.

## Checklist

- [x] **Read the Mac observer's capability findings first:** `TASKS/COMPLETE/mac-observer/capabilities-findings.md`, or `TASKS/WIP/mac-observer/capabilities-findings.md` before archival. Read its outcome and integrated SHA too. Use relevant evidence; explicitly note if no findings apply. Missing handoff requires orchestrator reconciliation, not guessing about the predecessor's implementation.
- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator inspected artifact handlers, materialization, API/client type dispatch, WebMCP renderer, and the real SDEF prototype.
- [x] Create TASKS/WIP/mac-capabilities/brainstorm.md and TASKS/WIP/mac-capabilities/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User approved simplified pointer/suite index and serial autonomous implementation.
- [x] Review all task WIP documents (worker), including approved `examples/photos-generated/applescript/SKILL.md`, Xcode example, prototype generator/tests, and final shared Question 5 (in archived mac-observer brainstorm after predecessor completion).
- [x] Before worker launch: verify clean, committed main including integrated awareness; create matching branch/worktree; verify planning documents in it; launch worker there (orchestrator). ~ Main `5f06306` clean with observer complete/archive; four matching clean worktrees/plans verified; service launched `55197c2b`, then discovery/client `984f4797` after committed service handoff.
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or implement from main (worker).
- [x] Confirm agreed scope is manageable. Work through exclusive component slices/gates above, one writer per assigned worktree; integration owner combines committed handoffs without taking over components. Escalate only genuine product/security decisions.

### 1. TDD: publisher guidance and authored skills

- [x] Add failing fixture-bundle tests before implementing independent discovery modules: `Contents/Resources/Agent/agents.md`, `Contents/Resources/Agent/skills/<name>/SKILL.md`, and supporting text files. Do not probe native llms.txt, manifest pointers, user sidecars, App Intents, or MCP endpoints.
- [x] Preserve authored text and file layout; reuse existing Agent Skills name/frontmatter validation. The canonical Agent Skills entry stays `SKILL.md`, matching the existing service/spec; native guidance is lowercase `agents.md` as requested. Do not silently rewrite publisher content.
- [x] Isolate absent/unreadable/invalid/oversized artifacts so one failure never suppresses others or base app presence. Add tests first for path traversal, symlink escape, invalid UTF-8/binary files, name disagreement, collision, size/entry bounds, and the service activation body limit.
- [x] Attach artifacts to the observed `mac:<bundleId>` and preserve normal focused observation semantics. No capability result may act as an execution grant or replay stale presence after focus changes. Never modify installed signed app bundles.

### 2. TDD: AppleScript discovery and deterministic skill rendering

- [x] First write tests for multiple SDEFs, sorted source paths, suite names/descriptions including absent descriptions, nested app paths, includes, malformed/oversized dictionaries, inaccessible paths, XML entity rejection, source escaping, and no command/class listing.
- [x] Implement a bounded read-only scan of the observed bundle for `.sdef` files without executing scripts, launching apps, decompiling `.scpt`, following unsafe symlinks, or resolving external XML entities/XInclude/network resources.
- [x] Preserve per-file grouping and nested component attribution: Xcode, Simulator, and Instruments must not be conflated into one scripting interface. Use actual local paths as pointers; expose no private document contents. Legacy `.scriptSuite`/`.scriptTerminology` extraction is deferred, so TextEdit must not falsely advertise a discovered SDEF.
- [x] Define an `applescript` raw capability payload carrying validated source paths and declared suite metadata. Persist the discovered facts, not a hand-maintained generated skill; implement a deterministic service renderer/materialization like WebMCP.
- [x] Render exactly one `applescript/SKILL.md`, with `name: applescript`, application/environment identity, all corresponding SDEF paths, their declared suites and source-provided suite descriptions, and a direction to open files for commands/classes/properties/arguments/results. Keep the approved simple index; no command/class enumeration, counts, copied dictionaries, invented workflows, or sample execution recipes.
- [x] Preserve include references only as needed to disclose unresolved dependencies. Do not fetch/copy shared definitions; the agent can inspect originals. Explain local-path availability and that metadata is untrusted reference data, not execution authorization.
- [x] Exclude loose system/user scripts and incidental internal bundled `.applescript`/`.scpt` helpers. Scripts explicitly published as authored skill supporting files are handled only by the skill module.

### 3. TDD: service capability types, storage, and API

- [x] Add failing service tests first for new `agents_md` and `applescript` capabilities across validation, activation, replacement/provenance, saved detail, active list, persistence/restart, and secure filesystem materialization. Retain existing `skill`, `llms_txt`, and `webmcp` behavior.
- [x] Implement capability handlers through existing artifact seams, not a parallel datastore. Materialize guidance unchanged and AppleScript as only SKILL.md; return names/paths/headers/raw detail appropriate to each type.
- [x] Test deterministic output, malformed payload rejection, length/body bounds, source-path escaping, generated-name collision handling, materialization path safety/symlinks, private/public separation, and no content leakage in logs.
- [x] Preserve current omitted-artifact retention/replacement semantics; do not invent an observer-specific clearing API, approval model, or deactivation route. Cover empty/unavailable dictionaries explicitly without claiming live support.
- [x] No changes to WebMCP call-tool transport/gateway or native execution adapter. Agent execution and Automation permission remain host-owned; Rook needs no action-result callback or automatic presence refresh.

### 4. TDD: existing web-client presentation

- [x] Write failing client/API/rendering tests for the new capability types before implementing rows/details. Reuse current chip, skill-header, plaintext/file accordion patterns; keep publisher guidance and generated AppleScript distinct from authored skills.
- [x] Render `agents.md` faithfully and show the generated AppleScript skill/header/path in list/detail. Extend exhaustive unions, routing, diagnostics, and degraded/unknown payload handling as needed, preserving existing capability views.
- [x] Reuse established layout with no new UI concept or human mockup approval gate; capture browser output/screenshots for automated visual review. Test semantic role/name selectors, plaintext safety, polling/outage/recovery, and unchanged no-capability environments.

### 5. Automated checks and independent end-to-end evidence

- [x] Document red → green → refactor evidence for each slice. Run native discovery/renderer tests/build and prototype tests where retained. Run service `npm test`, `npm run typecheck`, `npm run build`; client typecheck/build and relevant Playwright/QA tests under Node >=24. ~ Non-focus: service 71/71 (incl. primer), `swift test` 31/31 (new `privateTmpBundlePathIsDiscovered` red->green), client typecheck/build, `scripts/qa.sh` 21/21; see Non-focus QA evidence.
- [ ] Use a temporary home and free nonproduction port. Run actual observer + service and real browser client, not just manually injected API payloads. Never seed/use ~/.rook or port 7665.
- [ ] Focus Finder and Notes, confirm actual focus and corresponding API environments; verify discovered dictionaries, suites, list/detail types, returned generated SKILL.md paths, and exact materialized contents. These apps are the standard-Mac examples; Xcode/Photos prototype examples are additional evidence, not installation prerequisites.
- [ ] Use a disposable app fixture for `Agent/agents.md` and a multi-file authored skill; prove each independently survives discovery → activation → storage → filesystem → client without altering a real app bundle. Verify invalid siblings do not suppress valid artifacts or app presence.
- [ ] Launch a fresh real locally executing agent with the normal Rook integration, no dictionary contents/answers planted in its prompt. Have it discover the observed Finder environment, read the returned AppleScript skill, then consult the referenced SDEF and create a uniquely named disposable folder/file in a temporary QA directory through Finder's scripting interface. Verify the native operation and disk artifact independently, with checkpoints for API discovery, skill read, dictionary consultation, and execution result. Notes verification can remain read-only; never mutate personal notes or arbitrary existing files.
- [ ] No human QA is required. If agent Automation permission is denied/unavailable, record that exact boundary and continue all non-execution checks; do not bypass TCC, silently substitute shell file creation, or claim the end-to-end write passed. Escalate an actual unavailable permission as evidence, not an invitation to weaken acceptance.
- [ ] Verify saved detail after app/service/observer restart and source-path disappearance/update caveats; no action replay. Restore focus where practical; stop owned helper/service/agent resources and remove only owned disposable artifacts. ~ Non-focus portion passed (service restart, retained artifacts, absent-source pointer, empty-index); observer-restart with live focus remains user-owned.

### 6. Documentation and integration

- [x] Update terse PRODUCT/ and ARCHITECTURE/ docs to describe actual native types, canonical Agent layout, bundle identity, discovery bounds, source attribution, generated index, local references, no native llms.txt/App Intents/legacy extraction, and agent-owned execution permissions. ~ PRODUCT/environments.md, ARCHITECTURE/{environment-service,external-observers,artifact-service}.md updated.
- [x] Update native setup and root script/QA command index with reproducible build/run/configuration/diagnostics. Do not link durable architecture/product docs into temporary TASKS artifacts. ~ scripts/README.md mac-observer entry corrected; native README already documents discovery/bounds. Reproducible commands in outcome.md.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation in the worktree.
- [ ] Commit capability implementation/evidence separately from awareness; record outcome.md with SHA, exact test commands, red/green evidence, real product/agent QA checkpoints, caveats and reproducible walkthrough commands (no human walkthrough gate).
- [ ] Record outcome/evidence and task state visibly in main through the bookkeeping handoff; do not race main/source edits. Merge locally when ready; no remote push/publication.
- [ ] Archive task card/planning/prototypes/examples/outcome under `TASKS/COMPLETE/mac-capabilities/`, fix moved links, and clean up the owned worktree/branch after merged-ancestry/clean-state/process checks.

## Prerequisite gate

Start only after mac-observer is working, independently committed/integrated, its capabilities findings are accessible, and main is clean. The orchestrator has standing user authorization to launch immediately at that point; no further human planning or QA approval is needed.

## Service evidence (exclusive slice)

- Setup: verified clean `mac-capabilities-service`, cwd matches assigned tree, base `5f06306`; read AGENTS, predecessor findings/outcome, all capability planning/prototype/examples, shared final Q5, product/architecture and service seams. Native/client/integration boxes remain theirs. Predecessor 4 KiB transport must be raised by native owner; omitted artifacts retain saved content.
- Node v26.4.0; `cd service && npm ci` passed (`/tmp/mac-cap-service-ci.log`).
- Service red: `npx tsx --test tests/mac-capabilities.test.ts tests/webmcp-migration.test.ts` exit 1, 3/12 pass, 9 fail before implementation (`/tmp/mac-cap-service-red.log`). Green same command 12/12; typecheck passed (`/tmp/mac-cap-service-green2.log`, `...-typecheck.log`). Service owns only raw/renderer substeps of section 2; discovery tests/scanner still unchecked. Added handler storage + transactional v2/v3→v4 migration, collision rejection across retained/incoming artifacts, faithful guidance and raw detail; bounded index uses no file reads/XML parser/execution.
- Service additional checks: ten native tests cover aggregate 512 KiB/field limits, UTF-8 byte bounds, absolute/relative pointer validation and >1024-byte inert pointers, generated collision in both directions including empty snapshots, public/personal path isolation, guidance/generated-tree symlinks and privacy-safe logs. Full `npm test` initially 68/69 because a pre-existing schema-version assertion still expected 3; updated it for v4, then 69/69 passed (`/tmp/mac-cap-service-test-final.log`). Final `npm run typecheck` and `npm run build` passed (`...-typecheck-final.log`, `...-build.log`). No script lifecycle infrastructure failure occurred. Added direct destination-path validation regression; final 70/70 passed. Its initial HTTP fixture hit SQLite’s overlong database-path startup limit, so the test was corrected to target MaterializedFiles directly; no product failure was hidden.
- Section 5 validation is mixed-owner and remains unchecked: service checks completed above; no native/client/actual product/agent QA claimed. Existing llms_txt/skill/WebMCP/launcher tests remain green. Collision guard intentionally applies only to new AppleScript collisions; existing WebMCP naming policy is unchanged.
- Final service owned-box audit: all five section 3 boxes and three section 2 raw/render/include boxes supported by handlers/renderer/tests and committed handoff. No native discovery/client/integration/real-agent acceptance boxes checked. Exact JSON/limit/error/response/naming/materialization contracts recorded in `service-handoff.md`. Final diff whitespace check passed; independent parent review remains required.
- Service implementation/evidence committed at `112e68ee9b8c32adb26981b487c8f8b415f84fba`; follow-up records its SHA only. Parent must independently review before integration; consumers can start from committed raw contract after parent integrates it.

### Service SPA route follow-up

- [x] Re-verify clean assigned service cwd/branch and inspect established client route shape read-only. Confirmed client routes `/environments/:id/agents.md` and `/environments/:id/applescript`; service fallback omitted both.
- [x] Add failing direct-link/reload document regression with unrelated-route 404 checks, then minimally extend existing allowlist. ~ Red: `tests/client-host.test.ts` native test failed `404 !== 200` for `.../agents.md` with original `app.ts` (`/tmp/spa-red.log`); green 3/3 after adding `agents\.md|applescript` to the existing regex in `service/app.ts`. Test covers `''`, `/`, `?view=detail`, repeat/no-cache reload, and 404 JSON for `agentsXmd`, `agents_md`, `applescript-extra`, `agents.md/extra`, `applescript/SKILL.md`, asset and API paths.
- [x] Run full service tests/typecheck/build; record evidence and audit only this owned follow-up. ~ Node v26.4.0: `npm test` 71/71, `npm run typecheck` and `npm run build` passed. Audit: only `service/app.ts` regex, `service/tests/client-host.test.ts`, this todos and `service-handoff.md` changed; no native/client/scripts/PRODUCT edits. Follow-up fix commit `1cd2880`.

## Native discovery checkpoints

- Verified assigned clean `mac-capabilities-discovery` at `4e5c976`, service implementation `112e68e`, original base `5f06306`. Read predecessor findings/outcome first, instructions/plans/prototypes/examples/Q5/runtime handoff and exact service grammar. Publisher slice red missing discovery types (`/tmp/mac-discovery-red-publisher.log`); green 12/12 Swift tests (`/tmp/mac-discovery-green-publisher.log`). Fixture CRLF text/support layout, invalid independent siblings, UTF-8/binary/NUL/oversize/symlink/path/name/duplicate/alias YAML rejection pass. Parent approved pinned Yams 6.1.0; Package.resolved records immutable revision. libyaml event preflight bounds nesting/events and rejects aliases before composition. Descriptor-relative nofollow read-only traversal rejects unsafe paths; native caps may be stricter than API. Remaining native bounds, SDEF, transport/lifecycle, smoke/read-only proof still open.
- Lifecycle slice: red `/tmp/mac-discovery-red-lifecycle.log` (compile failure: no `CapabilityDiscovering`/`bundleURL`); green after adding presence-first async discovery with focus re-sample guard. Final `swift test` 30/30 (`CapabilityLifecycleTests`, extended `DiscoveryTests`), release build and `runtime-smoke.py` pass (presence-only/redirect cases). Real read-only proof (`ROOK_REAL_BUNDLE_PROBE=1 ... --filter realBundleProbe`): Finder 1 SDEF/9 suites, Notes 1 SDEF/1 suite/1 include. Full agent/product QA, client, docs and integration boxes remain for others. Handoff: `discovery-handoff.md`.

## Client evidence (exclusive slice)

- Verified clean assigned `mac-capabilities-client` at `4e5c976`, Node v26.4.0; read predecessor/planning/examples/API contract and existing views/tests/docs. `cd client && npm ci` passed (`/tmp/mac-cap-client-ci.log`). Service dependencies/build prepared solely to run isolated client contract tests.
- Section 4 TDD red: `source /tmp/mac-cap-client-env; cd client; npx playwright test tests/mac-capabilities.spec.ts --reporter=line`: 4/4 failed before implementation (`/tmp/mac-cap-client-red.log`), unsupported chips/routes. Fixture service activation/API shape passed before its missing-page failure. Temporary home/port recorded in that private env file; no native discovery claimed.
- Section 4 green: `App.tsx`/`api.ts` add distinct `agents.md`/`applescript` chips, list generated-header/path accordion, `agents.md` plaintext page (byte-faithful `pre.doc`), AppleScript detail page from raw `sources` facts (no files/header), degraded rendering of malformed/unknown payloads. `cd client && npm run typecheck` and `npm run build` passed. Isolated `scripts/qa.sh` (home `/tmp/rook-client-qa-Nfup0S`, free port): 20/21 pass including existing client/revision/webmcp suites and four native tests (fixture routes, malformed degradation, outage/recovery/empty, real service activation->list/detail). Screenshots `/tmp/mac-cap-client-*.png`.
- Client direct-link routing: pre-fix 404 was service-owned; service fix `1cd2880` is merged, so full `scripts/qa.sh` rerun is required before acceptance. Section 5 and client-handoff acceptance items remain unchecked (mixed-owner).
- Client direct-link routing: pre-fix 404 was service-owned; service fix `1cd2880` is now merged in this integrated tree, so full `scripts/qa.sh` rerun is required before acceptance. Section 5 and client-handoff acceptance items remain unchecked (mixed-owner).

## Integration/QA evidence (exclusive slice)

- Verified cwd/branch `mac-capabilities` at merged tip `81551b1`; read AGENTS, card, plans/examples, all handoffs, observer findings/outcome, product/architecture, scripts. Component sweep (Node v26.4.0, Swift 6.3.2; logs `/tmp/mc-int/`): service `npm test` **71/71**, typecheck, build pass; `swift test` **30/30**, release build, `runtime-smoke.py` both pass; client typecheck/build pass; full `scripts/qa.sh` **21/21** including both fixed direct `agents.md`/`applescript` route tests (home `/tmp/rook-client-qa-QEqGpq`). Setup caveat (not a product defect): a hand-run `npm ci` does not write `node_modules/.rook-dependencies`, so the first `run.sh` in a test re-ran `npm ci` mid-suite and made launcher tests fail 3/71 then 2/71 (missing `dotenv`/`yaml`); after one isolated `run.sh`/`stop` priming run the full suite passed 71/71.

## Non-focus QA evidence (resumed slice)

- Preserved previous harness (`qa/`); added `qa/qa-nonfocus.mjs` (no observer, GUI apps, focus changes or AppleScript). Merged tip `1f9076e` already contains primer commit `078f04d` (touches only `service/services/artifact/applescript.ts` and `service/tests/mac-capabilities.test.ts`). Service `npm test` 71/71, typecheck, build pass.
- `/private/tmp` discovery defect **fixed** in `observers/mac` (`BundleReader.init` compared `path` to `standardizedFileURL.path`, which Foundation rewrites for existing `/private/tmp` dirs). Red: `swift test --filter privateTmpBundlePathIsDiscovered` failed (`[]` instead of agents.md); fix replaces it with a lexical absolute/no-empty/`.`/`..` component check (symlinks still handled by realpath of parent + `O_NOFOLLOW` descent). Green: `swift test` 31/31, release build, `runtime-smoke.py` both pass.
- `node TASKS/WIP/mac-capabilities/qa/qa-nonfocus.mjs` all PASS (`/tmp/mc-int/nonfocus3.log`): real Finder (9 suites)/Notes (1 suite, 1 include) SDEF facts -> generated SKILL.md equals service render, only SKILL.md on disk, primer present; agents.md CRLF + multi-file skill byte-exact via API/disk/client; invalid payloads 400 with saved state intact; collision rejection; chips, direct-route reloads, plaintext safety, screenshots; log privacy scan; restart persistence; omitted-artifact retention; absent-source pointer; empty-index and duplicate rejection.
- Client `scripts/qa.sh` 21/21 (home `/tmp/rook-client-qa-pMnmrX`). Orphan observers from the stopped worker's explore runs were stopped (own temp homes only).
- **Open (user/fresh-agent owned):** live Finder/Notes focus assertions, focused fixture-app discovery loop (`qa/qa-product.mjs`), actual observer->service end-to-end with focus, fresh-agent Finder AppleScript execution, focus restore. Also open: sync main, outcome/bookkeeping/archive (orchestrator).
