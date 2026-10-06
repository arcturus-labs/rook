# Task execution: Environment service — 1

Official task: [environment-service-1](../../KANBAN/environment-service-1.md)
Planning directory: `TASKS/WIP/environment-service-1/`
Brainstorm: [brainstorm.md](brainstorm.md)
Worker/session: unassigned
Worktree: `<repo>/.worktrees/environment-service-1` (provisioned by orchestrator)
Branch: `environment-service-1`
Base commit: assigned at dispatch

Track progress in this checklist: check completed items and append ` ~ short update`. Add detail sections only when needed and reference them from the item. Requirements are agreed; escalate obvious omissions, not routine implementation choices. Use the final agreement in the brainstorm to resolve superseded earlier proposals.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Planning reviewed against component responsibilities and the agreed first increment.
- [x] Create `TASKS/WIP/environment-service-1/brainstorm.md` and `TASKS/WIP/environment-service-1/todos.md`, perform brainstorming and todo list generation, and update paths (orchestrator). ~ Six rounds complete; user authorized proceeding to the next step after final answers.
- [ ] Review all task planning documents (worker).
- [ ] Before worker launch: verify clean, committed main; validate harness launch into a pre-created worktree using a harmless dummy job; create matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### 1. Runnable backend and first persisted round trip

- [ ] Establish TypeScript/Node.js/Fastify tooling in `service/`; select maintained conventional dependencies, record Node requirement, and add a lockfile.
- [ ] Provide run, build/typecheck, and test commands. Bind to loopback; support an explicit port and isolated `ROOK_HOME` for tests/QA.
- [ ] Resolve `.env`/environment configuration and expand leading `~`; default `ROOK_HOME=~/.rook`. Create required directories without touching unrelated user data.
- [ ] Enable Fastify/Pino structured logging immediately, including rotating JSON files under `ROOK_HOME/logs/`; document levels, rotation/retention defaults, and filtering. Redact sensitive request fields and content.
- [ ] Implement a first TDD vertical slice: activate an environment with metadata → business service → persistence repository → real SQLite → get it back over HTTP.
  - [ ] `environments`: `environment_id` primary key; permits environments with no artifacts.
  - [ ] `artifacts`: `environment_id`, `type`, `name`, `personal`, `content_json`; primary key `(environment_id, type, name, personal)`, environment foreign key.
  - [ ] Types: `skill`, `llms_txt`, `reminder`, `metadata`. Observer inputs always `personal=false`.
  - [ ] Use migrations and transactions. Keep API, environment business logic, saved-artifact business logic, SQL repositories, and SQLite setup in their agreed directories.
  - [ ] Implement only the saved-artifact operations this slice needs; no duplicate stub store or full approval/authoring system.

### 2. Activation payloads, upserts, and files

- [ ] Write tests, then implement the accepted activation body: `environment_id`, optional `capabilities`, `reminders`, `metadata`; no observer or session argument.
  - [ ] Skill entry: `{type: "skill", files: {relativePath: utf8Text}}`; llms.txt: `{type: "llms_txt", text}`.
  - [ ] Require `SKILL.md` with valid YAML frontmatter and name; preserve the entire header as raw text between delimiters for listing. Use header name as skill identity.
  - [ ] Reject duplicate skill names, multiple llms.txt entries in one request, malformed bodies, unsupported types, and unsafe names/paths. Restrict skill filenames to contained relative paths; reject traversal, absolute paths, and symlink escapes.
  - [ ] Store scripts without executing them. UTF-8 text only.
  - [ ] Fixed internal names for llms.txt, observer reminder, and metadata; document these constants. Validate entire input before any persistence or file changes.
- [ ] Upsert supplied artifacts. Updating A after A+B retains B; replace the complete supplied skill's file map.
  - [ ] Omitted fields, empty capabilities array, and empty reminder string perform no update.
  - [ ] Nonempty reminder replaces its fixed-name observer artifact.
  - [ ] Supplied metadata replaces its object, including `{}`; omitted metadata remains unchanged.
  - [ ] Observer writes cannot overwrite personal rows. Do not expose personal authoring in this iteration.
- [ ] Materialize saved content under `ROOK_HOME/capabilities/` and `ROOK_HOME/reminders/`.
  - [ ] Reversible encoding of full environment IDs; no lossy slug or hash suffix. Reject unrepresentable/overlong filesystem paths rather than truncate.
  - [ ] Skills: `capabilities/<encoded-environment>/<skill-name>/SKILL.md` and supporting files; llms.txt: `capabilities/<encoded-environment>/llms.txt`; observer reminder: `reminders/<encoded-environment>/AGENTS.md`.
  - [ ] Return absolute paths; preserve unrelated capabilities. Replace a changed skill's complete directory so removed internal files do not linger.
  - [ ] Serialize conflicting updates and use safe replacement writes. Log database/materialization failures without logging contents.
  - [ ] Return success only after database and files succeed. Failed materialization returns an error, retains saved data for retry, and does not newly activate an incomplete environment. Never claim cross-database/filesystem atomicity.

### 3. Listing, details, deactivation, restart

- [ ] Implement and test the HTTP contract:
  - [ ] POST `/environments/activate`: accepted payload; 204 success.
  - [ ] POST `/environments/deactivate`: `{environment_id}`; 204 even if not active.
  - [ ] GET `/environments?active=true&inactive=false`: dictionary keyed by environment ID.
  - [ ] GET `/environments/detail?environment_id=...`: any saved environment; 404 if unknown.
  - [ ] Invalid requests: 400 with `{error: {code, message}}`; internal failures use a consistent non-leaking 5xx response and correlated logs.
- [ ] List values are capability-summary arrays: `{type, path, header?}`. Skill path is its directory; `header` is raw frontmatter text without delimiters. llms.txt returns type/file path only. No reminders or metadata in listing.
- [ ] Get returns `{environment_id, capabilities, reminders, metadata}`: full capability payloads plus materialized paths; reminders are an array of `{name, personal, text, path}`. Return neutral empty collections for absent capabilities/reminders/metadata; document exact response examples.
- [ ] Keep active IDs in memory. Activation marks active only after successful materialization; deactivation removes active presence without deleting database rows or files.
- [ ] Filtering: active = active IDs; inactive = saved IDs not active; both = union; neither = `{}`. No duplicate environments.
- [ ] Restart preserves SQLite and files but clears active IDs. Get/inactive listing still work; observers restore active presence by activating again.

### 4. Tests and diagnostics

- [ ] Automated tests for all four endpoints, payload validation, filter combinations, upsert/omission rules, raw headers, artifact identity, and restart persistence.
- [ ] Real SQLite and temporary-home filesystem integration tests; prevent tests from modifying `~/.rook`.
- [ ] Test skill-file replacement, retained deactivated files, unsafe paths, encoded-ID collisions, and materialization failure/retry.
- [ ] Test that observer upserts preserve a seeded personal row; no personal authoring API added.
- [ ] Exercise logging: correlate a failed request by request ID, inspect error stack/context, verify rotation with small test limits, and check sensitive payloads are absent.
- [ ] Run build/typecheck and the full test suite; resolve failures.

### 5. Independent running-product QA

- [ ] Start the actual service with a fresh temporary `ROOK_HOME` and a free loopback port; use HTTP calls rather than Fastify injection.
- [ ] Activate skills A+B, llms.txt, reminders, and metadata. List/get the environment; independently read returned file paths and inspect persisted SQLite rows.
- [ ] Update only A; verify B/reminders survive. Change A's file map; verify stale internal files disappear. Check empty-value and metadata replacement behavior.
- [ ] Deactivate; verify default listing omits it, inactive listing/get return saved data, and files remain.
- [ ] Restart the process; verify active listing starts empty while database/files/details survive. Reactivate and verify reuse/upserts.
- [ ] Send malformed and unsafe-path requests; verify errors, no unauthorized writes, and useful redacted diagnostics.
- [ ] Record actual commands, results, and evidence. If running-product QA cannot be performed, mark blocked rather than substituting tests.
- [ ] Update `AGENTS.md` with working run/test/QA/logging commands and requirements; keep architecture terse and aligned with implementation.

### 6. Completion

- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts and preserve deferred work in future cards.
- [ ] Merge locally when ready; no remote push without authorization.
- [ ] Move completed planning/outcome artifacts to `TASKS/COMPLETE/environment-service-1/`, update card links, and clean up the worktree.

## Dispatch ownership

- User authorized execution after approving the plan.
- One implementation lane: the first environment round trip is a tightly coupled API/SQLite/filesystem contract in a new backend. Splitting ownership before its bootstrap/interfaces exist would create overlapping package/config/test ownership and artificial handoffs. No other component implementation is included.
- Sole writer: `worker`, in orchestrator-provisioned `.worktrees/environment-service-1`, branch `environment-service-1`; automatic worktree allocation disabled.
- First gate: harmless read-only launch probe in that exact worktree. Stop if it cannot verify cwd, branch, base, planning files, or shared-main visibility.
- Writer implements and validates, commits its candidate, and returns evidence before integration. A fresh read-only reviewer checks the candidate; parent accepts findings and coordinates any fixes before routine integration.
- Shared progress: worker updates the main-checkout copy of this checklist after milestones as well as its worktree copy; parent owns the main task card. No other main-checkout edits during implementation. No push.

## Exclusions

Environment offers/approval enforcement, content approval hashes, personal authoring, edit/write endpoints, filesystem watchers, inactivity timeout, observer identity/session handling, MCP capabilities, event hooks, search, and activity history. No observer, plugin, or client implementation in this ticket. Agent-led personal authoring is future file-based work, not a UI form.
