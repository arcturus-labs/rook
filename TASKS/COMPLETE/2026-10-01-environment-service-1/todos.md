# Task execution: Environment service — 1

Official task: [environment-service-1](environment-service-1.md)
Planning directory: `TASKS/WIP/2026-10-01-environment-service-1/`
Brainstorm: [brainstorm.md](brainstorm.md)
Worker/session: unassigned
Worktree: `<repo>/.worktrees/environment-service-1` (provisioned by orchestrator)
Branch: `environment-service-1`
Base commit: assigned at dispatch

Track progress in this checklist: check completed items and append ` ~ short update`. Add detail sections only when needed and reference them from the item. Requirements are agreed; escalate obvious omissions, not routine implementation choices. Use the final agreement in the brainstorm to resolve superseded earlier proposals.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Planning reviewed against component responsibilities and the agreed first increment.
- [x] Create `TASKS/WIP/2026-10-01-environment-service-1/brainstorm.md` and `TASKS/WIP/2026-10-01-environment-service-1/todos.md`, perform brainstorming and todo list generation, and update paths (orchestrator). ~ Six rounds complete; user authorized proceeding to the next step after final answers.
- [x] Review all task planning documents (worker). ~ Read task, six-round agreement, architecture, worker and service/server/QA guidance.
- [ ] Before worker launch: verify clean, committed main; validate harness launch into a pre-created worktree using a harmless dummy job; create matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker). ~ Verified exact assigned cwd, environment-service-1 branch, clean db431fa base.
- [x] Confirm the agreed scope is manageable; escalate if further decomposition is needed. ~ One coherent HTTP/SQLite/filesystem round trip; no scope expansion needed.

### 1. Runnable backend and first persisted round trip

- [x] Establish TypeScript/Node.js/Fastify tooling in `service/`; select maintained conventional dependencies, record Node requirement, and add a lockfile. ~ Fastify + Pino + yaml + rotating-file-stream; Node >= 24 engines; package-lock committed.
- [x] Provide run, build/typecheck, and test commands. Bind to loopback; support an explicit port and isolated `ROOK_HOME` for tests/QA. ~ `dev`/`start`/`build`/`typecheck`/`test`; loopback 127.0.0.1; `ROOK_PORT`/`ROOK_HOME` env.
- [x] Resolve `.env`/environment configuration and expand leading `~`; default `ROOK_HOME=~/.rook`. Create required directories without touching unrelated user data. ~ dotenv + `~/` expansion; `capabilities/`, `reminders/`, `logs/` created mode 0700.
- [x] Enable Fastify/Pino structured logging immediately, including rotating JSON files under `ROOK_HOME/logs/`; document levels, rotation/retention defaults, and filtering. Redact sensitive request fields and content. ~ Rotating service.log (10M/1d/keep 5); reqId/operation/outcome fields; bodies/URLs/contents redacted; filtering in AGENTS.md.
- [x] Implement a first TDD vertical slice: activate an environment with metadata → business service → persistence repository → real SQLite → get it back over HTTP. ~ Test `activate persists metadata through HTTP, business services and real SQLite` green.
  - [x] `environments`: `environment_id` primary key; permits environments with no artifacts. ~ Agreed table; empty-env test green.
  - [x] `artifacts`: `environment_id`, `type`, `name`, `personal`, `content_json`; primary key `(environment_id, type, name, personal)`, environment foreign key. ~ As agreed.
  - [x] Types: `skill`, `llms_txt`, `reminder`, `metadata`. Observer inputs always `personal=false`. ~ Enforced in activation mapping.
  - [x] Use migrations and transactions. Keep API, environment business logic, saved-artifact business logic, SQL repositories, and SQLite setup in their agreed directories. ~ `user_version=1` migration; BEGIN IMMEDIATE upserts; agreed directories.
  - [x] Implement only the saved-artifact operations this slice needs; no duplicate stub store or full approval/authoring system. ~ upsert/ids/get only.

### 2. Activation payloads, upserts, and files

- [x] Write tests, then implement the accepted activation body: `environment_id`, optional `capabilities`, `reminders`, `metadata`; no observer or session argument. ~ Covered by invalid-payload + upsert tests.
  - [x] Skill entry: `{type: "skill", files: {relativePath: utf8Text}}`; llms.txt: `{type: "llms_txt", text}`. ~ As agreed.
  - [x] Require `SKILL.md` with valid YAML frontmatter and name; preserve the entire header as raw text between delimiters for listing. Use header name as skill identity. ~ Raw header preserved; name regex enforced.
  - [x] Reject duplicate skill names, multiple llms.txt entries in one request, malformed bodies, unsupported types, and unsafe names/paths. Restrict skill filenames to contained relative paths; reject traversal, absolute paths, and symlink escapes. ~ Tested incl. case-folding collisions, file/dir conflicts, symlink trees.
  - [x] Store scripts without executing them. UTF-8 text only. ~ Written as files; `NEVER_EXECUTED` probe in tests.
  - [x] Fixed internal names for llms.txt, observer reminder, and metadata; document these constants. Validate entire input before any persistence or file changes. ~ `FIXED_NAMES` in repository service; validate-then-save ordering.
- [x] Upsert supplied artifacts. Updating A after A+B retains B; replace the complete supplied skill's file map. ~ Tested.
  - [x] Omitted fields, empty capabilities array, and empty reminder string perform no update. ~ Tested.
  - [x] Nonempty reminder replaces its fixed-name observer artifact. ~ Tested (single-row replace).
  - [x] Supplied metadata replaces its object, including `{}`; omitted metadata remains unchanged. ~ Tested.
  - [x] Observer writes cannot overwrite personal rows. Do not expose personal authoring in this iteration. ~ PK includes personal flag; seeded-personal test green.
- [x] Materialize saved content under `ROOK_HOME/capabilities/` and `ROOK_HOME/reminders/`. ~ Reversible percent-encoding; absolute paths; full-skill replacement; sync serialization; redacted failure logs.
  - [x] Reversible encoding of full environment IDs; no lossy slug or hash suffix. Reject unrepresentable/overlong filesystem paths rather than truncate. ~ `encodeId`; 255-byte + 1024-byte path limits.
  - [x] Skills: `capabilities/<encoded-environment>/<skill-name>/SKILL.md` and supporting files; llms.txt: `capabilities/<encoded-environment>/llms.txt`; observer reminder: `reminders/<encoded-environment>/AGENTS.md`. ~ As agreed.
  - [x] Return absolute paths; preserve unrelated capabilities. Replace a changed skill's complete directory so removed internal files do not linger. ~ Tested stale-file removal.
  - [x] Serialize conflicting updates and use safe replacement writes. Log database/materialization failures without logging contents. ~ Synchronous service + temp/rename writes; sanitized `safeError`.
  - [x] Return success only after database and files succeed. Failed materialization returns an error, retains saved data for retry, and does not newly activate an incomplete environment. Never claim cross-database/filesystem atomicity. ~ Tested symlink-failure/retry; documented non-atomicity in outcome.md.

### 3. Listing, details, deactivation, restart

- [x] Implement and test the HTTP contract: ~ All four endpoints tested; unknown routes/methods return agreed `{error}` envelope (added setNotFoundHandler during review).
  - [x] POST `/environments/activate`: accepted payload; 204 success. ~ Tested.
  - [x] POST `/environments/deactivate`: `{environment_id}`; 204 even if not active. ~ Tested.
  - [x] GET `/environments?active=true&inactive=false`: dictionary keyed by environment ID. ~ Tested all flag combos.
  - [x] GET `/environments/detail?environment_id=...`: any saved environment; 404 if unknown. ~ Tested.
  - [x] Invalid requests: 400 with `{error: {code, message}}`; internal failures use a consistent non-leaking 5xx response and correlated logs. ~ Tested + logging tests.
- [x] List values are capability-summary arrays: `{type, path, header?}`. Skill path is its directory; `header` is raw frontmatter text without delimiters. llms.txt returns type/file path only. No reminders or metadata in listing. ~ Tested.
- [x] Get returns `{environment_id, capabilities, reminders, metadata}`: full capability payloads plus materialized paths; reminders are an array of `{name, personal, text, path}`. Return neutral empty collections for absent capabilities/reminders/metadata; document exact response examples. ~ Tested; examples in outcome.md.
- [x] Keep active IDs in memory. Activation marks active only after successful materialization; deactivation removes active presence without deleting database rows or files. ~ Tested incl. failure path.
- [x] Filtering: active = active IDs; inactive = saved IDs not active; both = union; neither = `{}`. No duplicate environments. ~ Tested.
- [x] Restart preserves SQLite and files but clears active IDs. Get/inactive listing still work; observers restore active presence by activating again. ~ Tested via rebuild + live restart in QA.

### 4. Tests and diagnostics

- [x] Automated tests for all four endpoints, payload validation, filter combinations, upsert/omission rules, raw headers, artifact identity, and restart persistence. ~ 7 inherited tests green.
- [x] Real SQLite and temporary-home filesystem integration tests; prevent tests from modifying `~/.rook`. ~ Temp homes everywhere; `~/.rook` verified untouched.
- [x] Test skill-file replacement, retained deactivated files, unsafe paths, encoded-ID collisions, and materialization failure/retry. ~ Covered.
- [x] Test that observer upserts preserve a seeded personal row; no personal authoring API added. ~ Covered.
- [x] Exercise logging: correlate a failed request by request ID, inspect error stack/context, verify rotation with small test limits, and check sensitive payloads are absent. ~ 2 new tests in `service/tests/logging.test.ts` green.
- [x] Run build/typecheck and the full test suite; resolve failures. ~ `typecheck` + `build` passed; 9/9 tests green.

### 5. Independent running-product QA

- [x] Start the actual service with a fresh temporary `ROOK_HOME` and a free loopback port; use HTTP calls rather than Fastify injection. ~ Live process on 127.0.0.1:48731, temp home; curl throughout.
- [x] Activate skills A+B, llms.txt, reminders, and metadata. List/get the environment; independently read returned file paths and inspect persisted SQLite rows. ~ Verified files + 5 artifact rows.
- [x] Update only A; verify B/reminders survive. Change A's file map; verify stale internal files disappear. Check empty-value and metadata replacement behavior. ~ Verified.
- [x] Deactivate; verify default listing omits it, inactive listing/get return saved data, and files remain. ~ Verified.
- [x] Restart the process; verify active listing starts empty while database/files/details survive. Reactivate and verify reuse/upserts. ~ Kill + relaunch verified.
- [x] Send malformed and unsafe-path requests; verify errors, no unauthorized writes, and useful redacted diagnostics. ~ 400s verified; log grep shows redaction + reqId correlation.
- [x] Record actual commands, results, and evidence. If running-product QA cannot be performed, mark blocked rather than substituting tests. ~ Recorded in `outcome.md`.
- [x] Update `AGENTS.md` with working run/test/QA/logging commands and requirements; keep architecture terse and aligned with implementation. ~ Build/QA + Logging sections written.

### 6. Completion

- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts and preserve deferred work in future cards.
- [ ] Merge locally when ready; no remote push without authorization.
- [ ] Move completed planning/outcome artifacts to `TASKS/COMPLETE/2026-10-01-environment-service-1/`, update card links, and clean up the worktree.

## Dispatch ownership

- User authorized execution after approving the plan.
- One implementation lane: the first environment round trip is a tightly coupled API/SQLite/filesystem contract in a new backend. Splitting ownership before its bootstrap/interfaces exist would create overlapping package/config/test ownership and artificial handoffs. No other component implementation is included.
- Sole writer: `worker`, in orchestrator-provisioned `.worktrees/environment-service-1`, branch `environment-service-1`; automatic worktree allocation disabled.
- First gate: harmless read-only launch probe in that exact worktree. Stop if it cannot verify cwd, branch, base, planning files, or shared-main visibility.
- Writer implements and validates, commits its candidate, and returns evidence before integration. A fresh read-only reviewer checks the candidate; parent accepts findings and coordinates any fixes before routine integration.
- Shared progress: worker updates the main-checkout copy of this checklist after milestones as well as its worktree copy; parent owns the main task card. No other main-checkout edits during implementation. No push.

## Exclusions

Environment offers/approval enforcement, content approval hashes, personal authoring, edit/write endpoints, filesystem watchers, inactivity timeout, observer identity/session handling, MCP capabilities, event hooks, search, and activity history. No observer, plugin, or client implementation in this ticket. Agent-led personal authoring is future file-based work, not a UI form.

## Review P2 fixes (worker note, 2026-10-06)
Independent review verdict OK with notes; all five P2 fixes applied on `environment-service-1` as commit `31c5b86` (neutral 404 message, last-good active retention on failed re-activation with test coverage for both cases, AGENTS.md placeholder cleanup + 1 MiB body-limit note, personal-skill propagation moved to Future behavior). Typecheck + build + 9/9 tests green. Awaiting acceptance; no merge/push.
