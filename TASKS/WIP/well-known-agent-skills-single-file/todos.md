# Task execution: Hierarchical single-file well-known agent skills

Official task: [well-known-agent-skills-single-file](../../KANBAN/well-known-agent-skills-single-file.md)
Planning directory: `TASKS/WIP/well-known-agent-skills-single-file/`
Worker/session: native async worker `4757e898-ea59-4827-90a3-426b58955f01` (`claude-bridge/claude-opus-5`).
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/well-known-agent-skills-single-file` (provisioned by orchestrator)
Branch: `well-known-agent-skills-single-file`
Base commit: `bf01f887143f2c0f8e6d6df969c6c8e6f225d510` (clean main including planning).

Worker owns task-driven implementation, test-first vertical slices, validation, PRODUCT/ and ARCHITECTURE/ updates, outcome, and routine local integration. Track progress here with checked boxes and concise evidence. Orchestrator owns task setup and dispatch, not implementation or end-of-task durable documentation. Do not start the archive follow-up in this worker.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator inspected contracts and relevant code during research; worker still reviews independently.
- [x] Create TASKS/WIP/well-known-agent-skills-single-file/brainstorm.md and TASKS/WIP/well-known-agent-skills-single-file/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ User explicitly authorized completion and immediate dispatch.
- [ ] Review all TASKS/WIP/well-known-agent-skills-single-file documents (worker).
- [x] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator). ~ Base bf01f887; worktree/branch verified clean; both plans present; async run 4757e898 dispatched. Worker must independently verify before coding.
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.
- [ ] Establish baseline and test-first shared probe seam.
  - [ ] Run current observer tests/typecheck/build; inspect service artifact validation and activation limits.
  - [ ] Add regression tests for asynchronous multi-capability probes, sibling-probe isolation, independent levels and existing llms behavior.
  - [ ] Extract llms.txt into its own probe module; keep shared hierarchy/report coordination in discovery/worker, and WebMCP untouched.
  - [ ] Extend Capability typing with the existing ordinary skill files shape.
- [ ] Implement v0.2.0 index parsing with tests written first.
  - [ ] Exact recognized schema URI; JSON shape, name/description/type/url/digest validation, bounded entry count, deterministic first-wins duplicates.
  - [ ] Relative URL resolution; archive/unknown-type skipping without archive download; malformed entries isolated from valid entries.
  - [ ] Direct nonredirected response and content-type rules; do not reuse llms text acceptance for JSON.
- [ ] Implement bounded skill fetching and integrity validation with tests written first.
  - [ ] SHA-256 of raw bytes using browser Web Crypto; compare required lowercase sha256 digest before decoding/BOM handling. Cover non-ASCII/BOM and mismatch/missing/malformed digests.
  - [ ] Decode valid UTF-8, parse YAML frontmatter robustly, validate current service-compatible name and index/frontmatter agreement; reject HTML and invalid artifacts individually.
  - [ ] Same-origin credentials included; cross-origin credentials omitted and explicit Chrome host grant required. Reject embedded credentials, unsupported schemes, HTTPS downgrade and configured Rook service origin. Test these boundaries.
  - [ ] Bound response bytes, concurrent downloads, entry count, total time and resulting serialized activation payload (including metadata/llms); oversized skill results cannot suppress a valid baseline leaf/llms report. Document actual chosen bounds and baseline limitations.
  - [ ] Failures produce content-free diagnostic categories only; never log remote content, metadata, sensitive URLs or parser error messages.
- [ ] Wire single-file discovery into shared concurrent per-level probing with integration regressions.
  - [ ] Root/intermediate/leaf indexes attach ordinary skills only to the matching environment.
  - [ ] Leaf always reports; only artifact-bearing ancestors report; each level reports once after its own probes, without cross-level blocking or focus-change cancellation.
  - [ ] Mixed llms/skill success, invalid frontmatter, HTTP/redirect/timeout/permissions/oversize and bad digests preserve unaffected artifacts and reporting.
  - [ ] No cache, server scouting subsystem, new endpoint/schema or archive extraction; no WebMCP connection/injection changes.
- [ ] Run relevant checks and preserve evidence: observer npm ci, npm test, npm run typecheck, npm run build; service npm ci/test/typecheck/build for real-service QA. Run client checks only if touched. Fix regressions before completion.
- [ ] Independently exercise actual product behavior with an isolated temporary-home service on a nonproduction port and loaded-extension browser fixture.
  - [ ] Seed root/intermediate/leaf indexes and real hashes, valid single-file skills, skipped archive and bad-digest entries plus llms.txt. Visit the leaf through the observer rather than simulating every activation directly.
  - [ ] Inspect list/detail and materialized SKILL.md/header/path for correct level placement and exact content; confirm missing ancestors/bad digest never activate as discovered artifacts and leaf still activates.
  - [ ] Preserve production ~/.rook and port 7665; stop only the owned isolated instance. Record commands, fixture inputs, observable outcomes and honest infrastructure limits. Public-site smoke checks are optional, never hermetic test assertions.
- [ ] Worker updates PRODUCT/ and ARCHITECTURE/ to match implemented discovery, hierarchy extension, integrity, limits/permissions, retained omission semantics and archive exclusion; update relevant Chrome README/setup/manifest description as needed. No durable docs links into TASKS/.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts. Outcome must include implementation decisions, residual limitations, exact check results and reproducible hands-on commands for the archive task.
- [ ] Merge locally when ready. No remote push/publication/deployment. Follow the integration reference; use supervisor if checkout/worktree integration is unsafe.
- [ ] Archive this task card and WIP documents under TASKS/COMPLETE/well-known-agent-skills-single-file/, repair their relative links and update archive follow-up references to completed plans/card/outcome. Keep archive task undispatched for its later research/planning assignment.
- [ ] Clean up worktree safely after integration, or report the precise retained path/branch if unable to remove the current worktree safely.

## Operational reporting

Keep the official card and WIP progress visible in the main checkout through coordinated bookkeeping only; all code and durable PRODUCT/ARCHITECTURE documentation changes stay in the assigned worktree until local integration. Initial branch/cwd verification and a progress update must confirm the main checkout is untouched by implementation. At completion include commit(s), validation evidence, output/artifact paths and remaining risks in the worker report. Substantial scope questions block the task and go to the orchestrator; do not silently add archive support.

## Blockers

None at planning completion. Record genuine blockers here and on the official task if encountered.
