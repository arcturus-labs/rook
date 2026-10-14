# Task execution: WebMCP — 1

Official task: `TASKS/KANBAN/webmcp-1.md`
Planning directory: `TASKS/WIP/webmcp-1/`
Worker/session: `worker`, section 1 committed; revived through sections 2–5 (committed) and now sections 6–7 (validation/QA + documentation).
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/webmcp-1` (orchestrator-provisioned; verified)
Branch: `webmcp-1` (verified)
Base commit: `fc3e0a102bddae730d9cc0adeb1938dedd0cd547`; worktree initially clean

Requirements: [brainstorm.md](./brainstorm.md), especially the final agreement and implementation clarifications. User approved continuing on the same branch after committing section 1; this dispatch implements section-2 backend integration only. Client UI changes, observer/transport and browser work are deferred. Track actual progress below; preserve evidence and report substantive deviations rather than silently changing scope. Shared bookkeeping remains parent-owned; no edits to the main checkout.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator reviewed environment/observer behavior and relevant service, persistence, materialization, observer, and fixture code.
- [x] Create TASKS/WIP/webmcp-1/brainstorm.md and TASKS/WIP/webmcp-1/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator).
- [x] Review all TASKS/WIP/webmcp-1 documents (worker). ~ Read task card, brainstorm/final clarifications, todos and all historical prior-conversation text, plus AGENTS, PRODUCT/ARCHITECTURE and worker guidance.
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker). ~ Exact assigned cwd/branch/base verified; initial `git status --short` empty. Main checked read-only and initially clean.
- [x] Confirm the agreed scope is manageable; escalate if further decomposition is needed. ~ Bounded to pure transformation, tests, example and this worktree checklist.

### 1. Transformation contract first (TDD)

- [x] Define one `webmcp` capability bundle per page/environment, not one capability per tool. Store serializable raw tool definitions; do not persist generated skill text in SQLite. ~ Raw bundle/tool types defined; persistence explicitly deferred to section 2, with no repository/schema change.
- [x] Write golden tests showing raw bundle → deterministic SKILL.md with valid YAML frontmatter and schema/reference files. Include exact HTTP invocation instructions, environment ID, unchanged tool names, configured service port, required/optional arguments, and error interpretation. ~ Readable raw fixture plus five golden output files. Internal future `POST /rook/webmcp/call-tool` contract is explicitly labeled unimplemented.
- [x] Cover stable ordering, empty bundles, changed definitions, Unicode, escaping of YAML/Markdown/JSON/shell examples, and generated-file/path collisions. Treat descriptions as untrusted data, not executable template fragments. ~ Eight focused tests, including executing generated shell against a capturing curl stub (no network).
- [x] Implement a pure renderer in its own module and retain a readable input/output example for John's QA inspection. Generate filesystem copies only during materialization. ~ `service/services/artifact/webmcp.ts` returns a file map; example and reproduction instructions in `service/tests/fixtures/webmcp/README.md`. No runtime filesystem writes or integration.

### 2. Persistence, activation, and agent discovery

- [x] Introduce type-specific validation/upsert/render handlers with a shared interface for skill, llms_txt, WebMCP, reminders, and metadata as appropriate. Keep SQLite mechanics in the repository/artifact layer; avoid a growing monolithic conditional.
- [x] Add PUT `/rook/environments/activate`. Preserve omitted artifacts; match existing `(type, name, personal)` identities. Replace matching ordinary artifacts; merge WebMCP tools by exact name, replacing the complete matching definition and preserving omitted tools.
- [x] Keep existing POST omission semantics. A supplied WebMCP bundle is a complete replacement of that bundle's definitions; an explicit empty tools list clears its tools. Omission is not deletion. Do not introduce environment-wide deletion semantics.
- [x] Test POST removal versus PUT merge, duplicate names, malformed schemas/JSON, limits, metadata/reminder behavior, preservation of personal content, and concurrent updates.
- [x] Integrate raw persistence and generated materialization into `service/repositories/artifacts.ts`, artifact/environment services, validation, and files. Check datastore constraints/version handling before changing types; never auto-reset user data.
- [x] Expose the bundle and generated skill path through list/detail so existing agent discovery can use it. Ensure restart retention, stale-file removal on regeneration, safe paths, root permissions, and activation failure bookkeeping remain correct.
- [x] Update client type handling/rendering so the new bundle does not crash or disappear from capability views; reuse existing visual patterns, do not redesign the client. Add regression coverage. ~ `webmcp` capability type in `client/src/api.ts`; list chip, environment row (`/webmcp` route), defensive tool accordions and `/webmcp` client page in `client/src/App.tsx`; SPA fallback allows `/webmcp` deep links in `service/app.ts`; `client/tests/webmcp.spec.ts` (4 tests: mocked payload rendering/collision, empty/missing/unnamed/non-object/unknown-type edges with UTF-8/escaping, webmcp absence, live activation plus restart saved-detail). Full Playwright (webmcp 4/4; client+revision 12/12), client typecheck/build, service 45/45 all pass.

### 3. Browser compatibility gate and deterministic fixture

- [x] Verify actual Chrome 155 APIs in an isolated QA profile before committing to transport plumbing: document.modelContext registration, getTools, executeTool, toolchange, main-world versus isolated-world access, and extension permissions.
- [x] Record browser version/flags, actual callable API shape, upstream package version, and native versus polyfilled behavior. Upstream currently documents `document.modelContext`; earlier navigator-based notes are historical, not implementation requirements.
- [x] Prove page-held SSE to the isolated loopback service works under Chrome's cross-origin/local-network/mixed-content restrictions. Keep connection credentials out of page-visible messages/URLs/logs where feasible. If the agreed transport cannot work, stop and report evidence rather than silently substituting a worker-held connection or third-party bridge.
- [x] Extend `dev/fixture-site/` with a locally built React/webmcp-react fixture and pinned dependencies: query with required/optional arguments, visible UI mutation, deliberate error, and conditional tool registration/removal. Preserve existing llms.txt checks.
- [x] Validate absent APIs report no tools without failing ordinary observation. Distinguish native API proof from the library's fallback polyfill; do not claim native support based only on fixture success.

### 4. Observer discovery and single-owner lifecycle

- [x] Discover only the live top-level page's own tools; do not probe ancestors for WebMCP or silently include iframe tools with colliding names. Keep existing ancestor llms.txt discovery intact.
- [x] Send raw serializable definitions, excluding callbacks/window handles. Preserve supported descriptive fields; do not invent standard prompt/resource support.
- [x] Refresh complete bundles on focused observation and toolchange; ensure late reports from navigated documents cannot overwrite current ownership/definitions. Definition refresh/reconnect alone must not keep an unfocused environment active indefinitely; separate snapshot maintenance from presence where needed.
- [x] Inject the WebMCP script only into the first eligible owner for a URL; duplicate tabs retain ordinary observation but no WebMCP connection. Use existing normalized web identity consistently for routing/ownership and test query/fragment variants.
- [x] Transfer ownership when the owner closes/navigates; re-elect after extension restart/worker suspension without duplicate connections. Bind ownership to tab plus document identity/generation, not tab ID alone.
- [x] Preserve Chrome host grants, incognito/service-origin exclusions, and failed-page rules. Test dynamic tools, duplicates, full navigation, SPA identity changes, and owner loss.

### 5. Connection and invocation vertical slice

- [x] Add page-held SSE dispatch and POST result transport with explicit connection registration, environment/document binding, unique call IDs, bounded pending calls, deadlines, and cleanup on shutdown/disconnect.
- [x] Validate transport identity and result correlation; reject forged, duplicate, late, or wrong-document results. Avoid permissive browser-origin access to the invocation endpoint. Keep approval UX out of scope, but retain transport trust boundaries.
- [x] Reconnect with bounded backoff/jitter and re-register after service restart. Add heartbeats/staleness detection; prevent duplicate EventSource/custom retry loops. Never replay tool calls on reconnect.
- [x] Track privacy-safe disconnect/reconnect counts, downtime, timeouts, and ownership changes. Document that suspended/discarded tabs cannot guarantee continuous availability and recover when execution resumes.
- [x] Implement HTTP callTool(environment_id, tool_name, args), aligned with renderer examples. Dispatch to the current owner document and return its structured result.
- [x] Return descriptive tool-result errors for unavailable page, missing tool, tool exception, navigation, timeout, and disconnect; keep malformed protocol requests as HTTP validation errors. Timeout must not imply a side effect was rolled back. Never automatically retry on another document.
- [x] Successful tool execution refreshes environment presence through existing lifecycle bookkeeping. Errors do not refresh presence; connection heartbeats do not refresh presence. Test expired-but-connected environments and session counters.
- [x] Test service/browser restart, sleep-like connection loss, owner transfer during calls, simultaneous calls, and bounded resource cleanup. Verify secrets in arguments/results/definitions never appear in logs.

### 6. Validation and requested product QA

- [x] Run service tests/typecheck/build (Node >=24), Chrome observer tests/typecheck/build per package scripts, fixture tests/build, client typecheck/build and relevant Playwright regressions. Record commands/results. ~ Re-run fresh after a machine sleep: service 51/51 + typecheck/build, observer 32/32 + typecheck/build, fixture 2/2 + build, client typecheck/build, Playwright 16/16, Pi plugin 1/1. See [qa-walkthrough.md](./qa-walkthrough.md).
- [x] Run independently verified real Chrome → observer → Rook → Pi QA with isolated ROOK_HOME/nonproduction port and a dedicated browser profile. No manual seeding for the core proof; no Playwright-based tool execution path. ~ Verified; evidence in [evidence/](./evidence/) and [images/](./images/).
- [x] Show John the raw bundle and generated skill transformation. Have real Pi discover the environment, read the generated skill, query the fixture and visibly mutate its UI through Rook; retain actual call/result evidence. ~ [pi-tool-transcript.json](./evidence/pi-tool-transcript.json), [pi-final.md](./evidence/pi-final.md), [generated-SKILL.md](./evidence/generated-SKILL.md).
- [x] Demonstrate error results, dynamic registration/removal, duplicate-owner handoff, service restart/reconnect, and saved skill availability with page closed. Verify successful-call presence refresh and failed-call non-refresh. ~ [recovery.json](./evidence/recovery.json) asserts each.
- [x] Show reachable public WebMCP demo sites, starting with https://agentcathq.github.io/webmcp-react/playground/ and another verified current example if available. Record exact URLs/support; public-site availability is exploratory, not the deterministic pass/fail gate. ~ Playground + Chrome Labs PizzaMaker; [public-sites.json](./evidence/public-sites.json).
- [x] Stop only owned QA processes and retain privacy-safe evidence. Never use normal ~/.rook or port 7665 for demos/seeding. ~ Owned Chrome/service/fixture stopped; isolated home/ports only.

### 7. Documentation and integration

- [x] Update PRODUCT/ and ARCHITECTURE/ with implemented bundle, POST/PUT, materialization, connection ownership, transport, lifecycle, and failure semantics; keep durable docs free of TASKS links. ~ `PRODUCT/environments.md`, `ARCHITECTURE/environment-service.md`, `external-observers.md`, `rook-client.md`.
- [x] Update fixture/observer/setup documentation and Demo — 1 with validated commands, browser prerequisites, walkthrough, limitations, and diagnostics. Do not describe proposed APIs as tested behavior. ~ `dev/fixture-site/README.md`, `observers/chrome/README.md`, `service/tests/fixtures/webmcp/README.md`, `TASKS/KANBAN/demo-1.md`, plus [qa-walkthrough.md](./qa-walkthrough.md).
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready.
- [ ] Clean up worktree.

## Demo acceptance gates (John's personal walkthrough)

Not implementation work: four things John verifies by hand before Demo — 1 is ready. Each maps to committed evidence plus a live isolated run (service `17685`, fixture `17686`, own Chromium profile under `.rook-demo/showme/`).

- [ ] **Understand the demo WebMCP input** — what the observer captures and persists: tool `name`/`description`/`title`, `inputSchema` (properties + `required`), `annotations` (`readOnlyHint`/`consequentialHint`/`untrustedContentHint`), and `origin`. Read `dev/fixture-site/README.md` (the four-tool table), the committed raw example `TASKS/WIP/webmcp-1/evidence/observed-bundle.json`, and the live `GET /rook/environments/detail?environment_id=web:127.0.0.1:17686` `webmcp.tools` array.
- [ ] **Understand the generated skill and the conversion** — raw bundle → deterministic `SKILL.md`: YAML frontmatter, the invocation contract, per-tool JSON identity blocks, and the exact per-tool `curl … /rook/webmcp/call-tool` heredoc templates. Read the committed `TASKS/WIP/webmcp-1/evidence/generated-SKILL.md`, the inspectable golden `service/tests/fixtures/webmcp/generated/SKILL.md` (+ `references/`), and the renderer `service/services/artifact/webmcp.ts`. Confirm no generated text is stored in SQLite (only raw `{type, tools}`).
- [ ] **Call the API endpoints directly in curl and understand each** — `POST`/`PUT /rook/environments/activate` (snapshot vs tool-name merge), `GET /rook/environments` (active list), `GET /rook/environments/detail` (raw tools + generated path), and `POST /rook/webmcp/call-tool` (`isError` result semantics, success refreshes presence). Worked examples in `ARCHITECTURE/environment-service.md` and the live commands used in this worktree's show-me run.
- [ ] **See it working inside a Rook-equipped agent** — a real Pi session (`pi -e plugins/pi`, same `ROOK_HOME`/port) discovers the environment, reads the generated `SKILL.md` + input schemas, then calls `query_fixture` and `set_status` so the page visibly changes. Committed transcript: `TASKS/WIP/webmcp-1/evidence/pi-tool-transcript.json` and `pi-final.md`; walkthrough `TASKS/WIP/webmcp-1/qa-walkthrough.md`.
- [ ] **Inspect the stub-site manifested skill** — read [`manifested-skill.md`](./manifested-skill.md), the exact `capabilities/<encoded-id>/webmcp/SKILL.md` rendering produced from the stub-site bundle. Confirm how WebMCP content becomes agent skill text: full inline definitions, tool-named sections, and `environment_id` → `tool_name` → `args` request fields.

## Renderer and error-mapping revisions (John's follow-up decisions)

These supersede the earlier "errors are HTTP 200 results" and "per-tool reference files" decisions. Reference: [mcp-http-error-mapping.md](./mcp-http-error-mapping.md) (brainstorming guidance, not a hard spec).

- [x] **Single-file generated skill** — the renderer emits only `SKILL.md` (no `references/` directory, no per-tool JSON, no separate input/output schema files). All known WebMCP information for each tool (full definition, `inputSchema`, `annotations`, `origin`, `title`, `description`) is inlined in `SKILL.md`. Golden `SKILL.md` rewritten from the renderer byte-for-byte; `references/` deleted; renderer/artifacts tests updated. ~ service 52/52.
- [x] **Drop the dot-prefix directory** — materializes at `capabilities/<encoded-id>/webmcp/SKILL.md` (and `.../personal/webmcp/SKILL.md`), not `.webmcp`. Accepted collision risk with an ordinary skill named `webmcp` is tested as shared-directory behavior; docs updated (`ARCHITECTURE/environment-service.md`). ~ service 52/52.
- [x] **Tool-name sections** — sections use the exact tool name (``### `find_items` ``), never `Tool N`. Newline-flattened headings; exact names preserved in JSON and curl templates. ~ service 52/52.
- [x] **Consistent argument order** — every invocation template uses `environment_id` → `tool_name` → `args`, asserted by executing the emitted `curl` heredoc bodies. ~ service 52/52.
- [x] **Adopt HTTP statuses instead of 200-for-everything** — `callToolResponse` maps outcomes; `POST /rook/webmcp/call-tool` returns the mapped status with a structured `{isError, code, message, httpStatus, retryable}` body. ~ service 52/52.
- [x] **Map server-originated errors** — Rook's own failures: unknown `environment_id`→404, `page_unavailable`→503 (retryable), `timeout`→504, `busy`→429, `navigation`/`disconnect`→409/503, malformed protocol→400, forged/duplicate results→403/409. `tool_unavailable` is page-reported (see next) →404. Real-HTTP status test added. ~ service 52/52.
- [x] **Map page-originated tool errors** — when the page actually runs a tool and returns `isError:true`, the mapping uses the site `structuredContent.code` (mapped case-insensitively through the taxonomy) with a `tool_error`→500 fallback that keeps the full page payload under `pageContent`. Unrecognized `content`/`structuredContent` shapes are still successful executions only at the convention-detection layer; only a detected error is mapped. New dedicated observer HTTP checks assert 404/503 for deregistered/closed states; fixture QA README records the fixture's rough `content`/`structuredContent` shapes. ~ service 52/52 + observer 32/32.

## Dispatch prerequisites and residual risks

- User authorized committing all current planning and the inspected show-me skill before dispatch. Fresh-context GPT-6 Astra low review found no substantive unanswered questions; browser feasibility remains a gate.
- Initial dispatch is bounded to section 1 (pure transformation contract, renderer, tests and example). Subsequent persistence/browser/transport stages follow after this checkpoint; no parallel writers or premature full-task completion.
- Browser API and page-held loopback SSE feasibility require real-browser proof (section 3). Documentation was inspected during planning; runtime compatibility has not been tested.
- Endpoint paths, concrete limits, heartbeat intervals, and handler interface details are bounded implementation choices. Escalate only if they alter agreed product behavior.

## Section-1 checkpoint evidence

- Workspace: verified exact assigned cwd, branch `webmcp-1`, base `fc3e0a102bddae730d9cc0adeb1938dedd0cd547`, and initially empty status. Main checkout inspected read-only; no shared files edited.
- Runtime/dependencies: Node `v26.4.0`; `cd service && npm ci` passed (80 packages; audit: zero vulnerabilities).
- TDD red: `cd service && npx tsx --test tests/webmcp-renderer.test.ts` failed before renderer implementation with `ERR_MODULE_NOT_FOUND` for `services/artifact/webmcp.js`. Goldens and tests were authored first. The first implementation run exposed a test-stub argument parsing bug (Node interpreted curl flags); adding the explicit `--` separator fixed the stub, not the renderer contract.
- Final focused test run: `cd service && npx tsx --test tests/webmcp-renderer.test.ts` — **8/8 passed**. Includes byte-for-byte golden output, existing skill/YAML validation, full schema/definition preservation, immutable/stable ordering, empty/changed/removed tools, hostile shell/Markdown/YAML/JSON data, safe generated paths, configured origin validation, missing/boolean schemas and external refs.
- `cd service && npm run typecheck` — **passed**, including scripts TypeScript checks.
- `cd service && npm run build` — **passed**.
- `cd service && npm test` — **30/30 passed**, including environment persistence/lifecycle, personal artifact preservation, filesystem permissions/symlink safety, logging/privacy, configuration, client hosting and isolated managed-script regressions.
- Ran the README's standalone `npx tsx -e ...` reproduction command and inspected the printed skill: nonproduction origin, unchanged names, linked full schemas, required/optional guidance and explicit future-API notice present. No browser or invocation was launched; this is transformation QA, not end-to-end QA.
- Inspectable input/output: [example README](../../../service/tests/fixtures/webmcp/README.md), [raw bundle](../../../service/tests/fixtures/webmcp/raw.json), [generated skill](../../../service/tests/fixtures/webmcp/generated/SKILL.md). References are adjacent to the generated skill.
- At the section-1 checkpoint, sections 2–7 were **not implemented** (see subsequent backend checkpoint below). Later integration must validate runtime payloads/limits, persist raw definitions only, supply configured origin, prevent cross-artifact root collisions, atomically replace the full generated tree, and wire list/detail/client plus invocation/transport. No API, database, observer, client or current materialization source was changed.
- Next feasibility checkpoint: before transport plumbing, verify actual Chrome 155 document.modelContext shape/ownership and native-versus-polyfill behavior, then page-held SSE to an isolated loopback service under real browser security restrictions. No compatibility claim is made here. Independent reviewer gate remains parent-owned.

## Section-2 backend checkpoint

- Revived at clean `webmcp-1` commit `fab96a372b47144b528128adc188aaa05dd84842`; section-1 commit retained unchanged. Same assigned worktree; main not edited. User deferred their review and authorized the next branch-only chunk; independent review remains required before integration.
- **Approved compatibility decision:** supervisor approved the narrow transactional v2→v3 artifacts-table migration, preserving all raw rows, personal identities, constraints and environment lifecycle bookkeeping. Version changes only on commit; failure rolls back. v1/unknown versions remain rejected; no reset or database-file deletion. Approval and behavior recorded in durable architecture/setup docs.
- Shared per-type parse/upsert/render/detail handlers now cover ordinary skills, llms.txt, WebMCP, reminders and metadata. Artifact repositories retain SQL ownership and resolve merges inside the write transaction.
- POST snapshots replace supplied bundles (including empty tools); PUT merges exact tool names, replacing complete matching definitions. Omitted artifacts and personal rows remain intact; matching ordinary artifacts replace entirely. Metadata is not a field merge; empty reminders still mean omission.
- SQLite stores raw `{type, tools}` only. The renderer's derived file map is materialized in reserved `.webmcp` roots, separate from ordinary skills named `webmcp`; full staged-tree replacement removes stale references and rolls back failed promotion. List exposes generated header/path; detail exposes raw tools/path. Existing response shapes remain compatible for existing types.
- Explicit validation limits: 256 tools, 1 MiB resulting raw bundle, 1024 UTF-8 bytes per name, JSON nesting 64; existing HTTP 1 MiB limit unchanged. Structural schema validation accepts default 2020-12 or explicit draft-07/2019-09/2020-12; no remote reference resolution, schema compilation or argument execution.
- TDD: initial new tests **9 failed / 1 passed** against the unimplemented seam (400/404 responses and schema still v2). Added failure/limits/privacy regressions after initial green. Final focused renderer/backend/migration tests **23/23 passed**; full service suite **45/45 passed** on Node `v26.4.0`. `npm run typecheck` and `npm run build` passed. One intermediate typecheck caught missing PathLike annotations in the rename-failure test stub; fixed before final validation.
- Real HTTP QA against built service, isolated worktree home and ephemeral nonproduction port proved POST/PUT behavior, raw-only SQLite, collision-safe paths, schema v3, stale-file removal and empty active state on restart. All owned service instances stopped; home/evidence retained. See [backend evidence](./backend-evidence.md).
- Durable docs now describe implemented backend behavior and the narrow migration. No client, observer or transport source changed. Client checkbox remains open; no actual WebMCP discovery/invocation or native browser support claimed.
- Next: client capability types/views need WebMCP handling. Preserve section 3's real Chrome API/native-vs-polyfill and page-held loopback-SSE feasibility gate before any transport implementation. Review both branch commits before integration.

## Section-3 checkpoint (browser feasibility + deterministic fixture)

- Feasibility gate **passed** against real headed Chrome 155.0.8059.40 driven over CDP; evidence in [browser-feasibility.md](./browser-feasibility.md), raw probe scripts under `.rook-demo/feasibility/` (gitignored).
- `document.modelContext` is **not** on by default: it is an Origin Trial (Chrome 149+) with a local-dev flag whose base feature is `WebMCP`, so the command-line form is `--enable-features=WebMCP` (the `chrome://flags/#enable-webmcp-testing` entry maps to `blink::features::kWebMCP`). Raw `--enable-webmcp-testing` does not work.
- API shape corrected vs earlier notes: `executeTool(RegisteredTool, inputObject?)` takes a `RegisteredTool` object (from `getTools()`), not a name, and resolves to a stringified `DOMString` result. Tool map is per-document and shared across execution worlds: an isolated-world (content-script) context discovers and executes main-world tools with no main-world injection.
- `getTools()` includes same-origin iframe tools; `tool.window === window` selects only the top-level document's own tools. A throwing tool rejects with a generic DOMException (`UnknownError` in 155; spec `OperationError`) without leaking the site exception.
- Native vs polyfill is decidable: webmcp-react v1.2.1 marks its polyfill with `__isWebMCPPolyfill` and installs `document.modelContext` as a main-world expando, which an isolated-world observer cannot see — so absent native support reports no tools (correct degradation), and the fixture/QA must use the flag for the native proof.
- Page-held SSE to a loopback service at a different port is cross-origin and requires CORS; verified working with `Access-Control-Allow-Origin: *`, failing without it. Loopback satisfies `SecureContext`.
- Fixture built on `webmcp-react@1.2.1` + React 19 (pinned via `package-lock.json`): `query_fixture` (required+optional args), `set_status` (visible mutation), `fail_deliberately` (structured error), `dynamic_echo` (conditional registration/removal). Verified in real Chrome: native status shown, correct tool set, native `executeTool` returns structured JSON, `set_status` changes the visible banner, and toggling registers/removes `dynamic_echo`.


## Sections 4–5 transport milestone

- Workspace verified at `dd85e4a`, branch `webmcp-1`, exact assigned worktree. Inherited uncommitted service transport files were inspected, not treated as accepted implementation. Prior commits remain unchanged.
- Kept: environment snapshot/presence separation, raw bundle handler reuse, best-effort native string result decoding, route/app integration intent. Reworked: unauthenticated takeover and wildcard invocation CORS, token issuance/correlation, replacement/shutdown cleanup, capacity/deadline handling, tests. Added observer ownership and page transport from scratch.
- Ownership uses normalized leaf IDs plus Chrome tab/document IDs, serialized reconciliation and session storage across worker suspension. Duplicates retain ordinary llms.txt/focus reporting but never receive an owner script. Host-grant loss, failed pages, navigation, SPA identity changes and closure remove/transfer owners. Content scripts use native isolated-world `document.modelContext`, filter `tool.window === window`, preserve serializable descriptive fields, and execute the actual `RegisteredTool` object.
- Privileged registration issues random short-lived connection credentials; page SSE/results require those credentials. Invocation/registration reject arbitrary web origins and rebinding hosts. Native EventSource requires a credential in its URL; it stays in the isolated script/network request, never page DOM/window messages or service logs. Same-user processes and installed extensions remain trusted; this is not approval UX.
- Snapshots use the raw replacement handler without presence refresh. Only successful structured tool execution refreshes lifecycle bookkeeping. Calls are bounded (128 pending; 256 registrations), deadline-bound and never replayed. Replacement, disconnect and shutdown settle pending calls. Page retry closes EventSource before bounded jittered backoff; heartbeat watchdog recovers after suspension. Suspended/discarded documents cannot guarantee availability, and timeout/disconnect cannot imply rollback.
- Automated coverage: service transport authentication/correlation, simultaneous calls, stale/duplicate results, expiry/session counters, capacity/backpressure, privacy sentinel, real HTTP SSE; observer normalized ownership/handoff/restart-state, stale senders, grants/exclusions, raw discovery/dynamic removal, unsupported APIs, invocation objects, navigation, deadlines and sleep-like staleness. Focused native Chromium integration proves actual observer → SSE → HTTP query/mutation, owner transfer, dynamic removal and service restart, without a Playwright tool-execution path.
- Validation on Node `v26.4.0`: service **51/51** tests plus typecheck/build; observer npm ci/typecheck/build plus **32/32** tests. Initial type errors were corrected. Initial observer E2E failed waiting for serviceworker because fresh worktree had no `dist/`; building fixed it. Native test's initial TSX `__name` injection issue was corrected by registering fixture site code as an untransformed page script.
- Evidence is in `service/tests/webmcp-transport.test.ts` and `observers/chrome/tests/webmcp-{owner,page,transport}.test.ts`. All test services use temporary homes and ephemeral/nonproduction ports and clean up their owned processes.
- Sections 6–7 remain unchecked: this is not the requested real Chrome/Pi product walkthrough, public-site QA, durable documentation update, or integration. Independent review remains required before acceptance/integration.

## Sections 6–7 milestone

- Revived at clean `webmcp-1` commit `a6b4690` after the prior worker hit a usage limit post-QA; the fallback worker re-verified the worktree/branch/base and found the uncommitted sections 6–7 work (durable docs, `evidence/`, `images/`). The operator machine had slept mid-run, so all owned Chrome/service/fixture processes were stopped and every validation command re-run fresh rather than trusting interrupted-run logs.
- Kept the inherited durable-doc, client accordion-styling, and renderer/fixture contract-text edits (they match the committed sections 4–5 semantics). No implementation rework was required. Re-ran: service 51/51 + typecheck/build, observer 32/32 + typecheck/build, fixture 2/2 + build, client typecheck/build, `scripts/qa.sh` Playwright 16/16, Pi plugin 1/1.
- Real Chrome → observer → Rook → Pi QA is fully evidenced: raw bundle and generated skill transformation, Pi discovery plus `query_fixture`/`set_status` invocation with visible UI mutation, deliberate error with presence non-refresh, dynamic registration/removal, duplicate-owner handoff, presence expiry/reactivation, service-restart reconnect, and page-closed `page_unavailable` with saved skills intact. See [qa-walkthrough.md](./qa-walkthrough.md), [evidence/](./evidence/), [images/](./images/).
- Public demo sites verified native: `agentcathq.github.io/webmcp-react/playground/` (WebMCP Wordle) and `googlechromelabs.github.io/webmcp-tools/demos/pizza-maker/` (Chrome Labs). Both were re-confirmed reachable (HTTP 200) after the sleep; the fixture remains the deterministic gate.
- Durable docs updated without TASKS links; Demo — 1 rewritten to the validated WebMCP scenario. The `sync main / record in main / merge / cleanup` steps remain parent-owned and are intentionally left unchecked.
