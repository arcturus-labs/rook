# Task execution: WebMCP — 1

Official task: `TASKS/KANBAN/webmcp-1.md`
Planning directory: `TASKS/WIP/webmcp-1/`
Worker/session: not assigned; planning only
Worktree: `.worktrees/webmcp-1` (not provisioned; orchestrator owns provisioning)
Branch: `webmcp-1` (not provisioned)
Base commit: to be recorded at dispatch from clean, committed main

Requirements: [brainstorm.md](./brainstorm.md), especially the final agreement and implementation clarifications. User approved closing brainstorming and generating this plan. No worker has been dispatched. Track actual progress below; preserve evidence and report substantive deviations rather than silently changing scope.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator reviewed environment/observer behavior and relevant service, persistence, materialization, observer, and fixture code.
- [x] Create TASKS/WIP/webmcp-1/brainstorm.md and TASKS/WIP/webmcp-1/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator).
- [ ] Review all TASKS/WIP/webmcp-1 documents (worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### 1. Transformation contract first (TDD)

- [ ] Define one `webmcp` capability bundle per page/environment, not one capability per tool. Store serializable raw tool definitions; do not persist generated skill text in SQLite.
- [ ] Write golden tests showing raw bundle → deterministic SKILL.md with valid YAML frontmatter and schema/reference files. Include exact HTTP invocation instructions, environment ID, unchanged tool names, configured service port, required/optional arguments, and error interpretation.
- [ ] Cover stable ordering, empty bundles, changed definitions, Unicode, escaping of YAML/Markdown/JSON/shell examples, and generated-file/path collisions. Treat descriptions as untrusted data, not executable template fragments.
- [ ] Implement a pure renderer in its own module and retain a readable input/output example for John's QA inspection. Generate filesystem copies only during materialization.

### 2. Persistence, activation, and agent discovery

- [ ] Introduce type-specific validation/upsert/render handlers with a shared interface for skill, llms_txt, WebMCP, reminders, and metadata as appropriate. Keep SQLite mechanics in the repository/artifact layer; avoid a growing monolithic conditional.
- [ ] Add PUT `/rook/environments/activate`. Preserve omitted artifacts; match existing `(type, name, personal)` identities. Replace matching ordinary artifacts; merge WebMCP tools by exact name, replacing the complete matching definition and preserving omitted tools.
- [ ] Keep existing POST omission semantics. A supplied WebMCP bundle is a complete replacement of that bundle's definitions; an explicit empty tools list clears its tools. Omission is not deletion. Do not introduce environment-wide deletion semantics.
- [ ] Test POST removal versus PUT merge, duplicate names, malformed schemas/JSON, limits, metadata/reminder behavior, preservation of personal content, and concurrent updates.
- [ ] Integrate raw persistence and generated materialization into `service/repositories/artifacts.ts`, artifact/environment services, validation, and files. Check datastore constraints/version handling before changing types; never auto-reset user data.
- [ ] Expose the bundle and generated skill path through list/detail so existing agent discovery can use it. Ensure restart retention, stale-file removal on regeneration, safe paths, root permissions, and activation failure bookkeeping remain correct.
- [ ] Update client type handling/rendering so the new bundle does not crash or disappear from capability views; reuse existing visual patterns, do not redesign the client. Add regression coverage.

### 3. Browser compatibility gate and deterministic fixture

- [ ] Verify actual Chrome 155 APIs in an isolated QA profile before committing to transport plumbing: document.modelContext registration, getTools, executeTool, toolchange, main-world versus isolated-world access, and extension permissions.
- [ ] Record browser version/flags, actual callable API shape, upstream package version, and native versus polyfilled behavior. Upstream currently documents `document.modelContext`; earlier navigator-based notes are historical, not implementation requirements.
- [ ] Prove page-held SSE to the isolated loopback service works under Chrome's cross-origin/local-network/mixed-content restrictions. Keep connection credentials out of page-visible messages/URLs/logs where feasible. If the agreed transport cannot work, stop and report evidence rather than silently substituting a worker-held connection or third-party bridge.
- [ ] Extend `dev/fixture-site/` with a locally built React/webmcp-react fixture and pinned dependencies: query with required/optional arguments, visible UI mutation, deliberate error, and conditional tool registration/removal. Preserve existing llms.txt checks.
- [ ] Validate absent APIs report no tools without failing ordinary observation. Distinguish native API proof from the library's fallback polyfill; do not claim native support based only on fixture success.

### 4. Observer discovery and single-owner lifecycle

- [ ] Discover only the live top-level page's own tools; do not probe ancestors for WebMCP or silently include iframe tools with colliding names. Keep existing ancestor llms.txt discovery intact.
- [ ] Send raw serializable definitions, excluding callbacks/window handles. Preserve supported descriptive fields; do not invent standard prompt/resource support.
- [ ] Refresh complete bundles on focused observation and toolchange; ensure late reports from navigated documents cannot overwrite current ownership/definitions. Definition refresh/reconnect alone must not keep an unfocused environment active indefinitely; separate snapshot maintenance from presence where needed.
- [ ] Inject the WebMCP script only into the first eligible owner for a URL; duplicate tabs retain ordinary observation but no WebMCP connection. Use existing normalized web identity consistently for routing/ownership and test query/fragment variants.
- [ ] Transfer ownership when the owner closes/navigates; re-elect after extension restart/worker suspension without duplicate connections. Bind ownership to tab plus document identity/generation, not tab ID alone.
- [ ] Preserve Chrome host grants, incognito/service-origin exclusions, and failed-page rules. Test dynamic tools, duplicates, full navigation, SPA identity changes, and owner loss.

### 5. Connection and invocation vertical slice

- [ ] Add page-held SSE dispatch and POST result transport with explicit connection registration, environment/document binding, unique call IDs, bounded pending calls, deadlines, and cleanup on shutdown/disconnect.
- [ ] Validate transport identity and result correlation; reject forged, duplicate, late, or wrong-document results. Avoid permissive browser-origin access to the invocation endpoint. Keep approval UX out of scope, but retain transport trust boundaries.
- [ ] Reconnect with bounded backoff/jitter and re-register after service restart. Add heartbeats/staleness detection; prevent duplicate EventSource/custom retry loops. Never replay tool calls on reconnect.
- [ ] Track privacy-safe disconnect/reconnect counts, downtime, timeouts, and ownership changes. Document that suspended/discarded tabs cannot guarantee continuous availability and recover when execution resumes.
- [ ] Implement HTTP callTool(environment_id, tool_name, args), aligned with renderer examples. Dispatch to the current owner document and return its structured result.
- [ ] Return descriptive tool-result errors for unavailable page, missing tool, tool exception, navigation, timeout, and disconnect; keep malformed protocol requests as HTTP validation errors. Timeout must not imply a side effect was rolled back. Never automatically retry on another document.
- [ ] Successful tool execution refreshes environment presence through existing lifecycle bookkeeping. Errors do not refresh presence; connection heartbeats do not refresh presence. Test expired-but-connected environments and session counters.
- [ ] Test service/browser restart, sleep-like connection loss, owner transfer during calls, simultaneous calls, and bounded resource cleanup. Verify secrets in arguments/results/definitions never appear in logs.

### 6. Validation and requested product QA

- [ ] Run service tests/typecheck/build (Node >=24), Chrome observer tests/typecheck/build per package scripts, fixture tests/build, client typecheck/build and relevant Playwright regressions. Record commands/results.
- [ ] Run independently verified real Chrome → observer → Rook → Pi QA with isolated ROOK_HOME/nonproduction port and a dedicated browser profile. No manual seeding for the core proof; no Playwright-based tool execution path.
- [ ] Show John the raw bundle and generated skill transformation. Have real Pi discover the environment, read the generated skill, query the fixture and visibly mutate its UI through Rook; retain actual call/result evidence.
- [ ] Demonstrate error results, dynamic registration/removal, duplicate-owner handoff, service restart/reconnect, and saved skill availability with page closed. Verify successful-call presence refresh and failed-call non-refresh.
- [ ] Show reachable public WebMCP demo sites, starting with https://agentcathq.github.io/webmcp-react/playground/ and another verified current example if available. Record exact URLs/support; public-site availability is exploratory, not the deterministic pass/fail gate.
- [ ] Stop only owned QA processes and retain privacy-safe evidence. Never use normal ~/.rook or port 7665 for demos/seeding.

### 7. Documentation and integration

- [ ] Update PRODUCT/ and ARCHITECTURE/ with implemented bundle, POST/PUT, materialization, connection ownership, transport, lifecycle, and failure semantics; keep durable docs free of TASKS links.
- [ ] Update fixture/observer/setup documentation and Demo — 1 with validated commands, browser prerequisites, walkthrough, limitations, and diagnostics. Do not describe proposed APIs as tested behavior.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready.
- [ ] Clean up worktree.

## Dispatch prerequisites and residual risks

- User authorized committing all current planning and the inspected show-me skill before dispatch. Fresh-context GPT-6 Astra low review found no substantive unanswered questions; browser feasibility remains a gate.
- Initial dispatch is bounded to section 1 (pure transformation contract, renderer, tests and example). Subsequent persistence/browser/transport stages follow after this checkpoint; no parallel writers or premature full-task completion.
- Browser API and page-held loopback SSE feasibility require real-browser proof (section 3). Documentation was inspected during planning; runtime compatibility has not been tested.
- Endpoint paths, concrete limits, heartbeat intervals, and handler interface details are bounded implementation choices. Escalate only if they alter agreed product behavior.
