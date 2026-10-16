# Mac observer dispatch and ownership

User authorized separately committing the two existing backlog edits; committed as `81856b4`. Planning commit is `17c80b1`. No unrelated changes remain at the clean-base gate. Observer runs first; capabilities starts only after observer review, automated product QA, local integration, and its findings handoff.

## Topology preflight

Classification: **multi-seam**. Native foreground/lifecycle/reporting and Node/shell launcher ownership/configuration have independently testable contracts. Use serial exclusive component writers, not concurrent issue-wide writers. All worktrees are orchestrator-created from the same clean committed main; no worker creates a worktree. Main-source writes, final integration, task archival, cleanup, and successor provisioning stay with the parent after worker handoff.

| Lane | cwd / branch | Exclusive write scope | Gate / durable handoff |
| --- | --- | --- | --- |
| Native runtime | `.worktrees/mac-observer-runtime` / `mac-observer-runtime` | `observers/mac/` Swift package/core/native tests and native README; `TASKS/WIP/mac-observer/runtime-handoff.md` | Swift red/green/build; commit and runtime contract/handoff |
| Owned launcher | `.worktrees/mac-observer-lifecycle` / `mac-observer-lifecycle` | root launcher `.sh`, `scripts/lib/` helper, scripts index, config/service tests if necessary; lifecycle-handoff.md | Fast-forward native handoff, then launcher/config red/green tests and committed handoff; no Swift source edits |
| Integration and real QA | `.worktrees/mac-observer` / `mac-observer` | Integrate committed component branches; QA-only harness, task checklist/outcome/findings and durable product/architecture docs | Actual isolated helper/service/browser QA, component checks; no new native/launcher product behavior; route defects to parent/component owner |
| Fresh review | same integration tree, read-only | No source/project edits | Review integrated diff, requirements, evidence; concise cited blockers/risks |

Shared boundary: runtime reads resolved `ROOK_PORT`, `LOG_LEVEL`, and `OBSERVER_REACTIVATE_PERIOD_SECONDS` environment values, validates them, and defaults sensibly for direct development launch. Launcher resolves existing Rook home/configuration precedence without inventing a separate Swift settings parser, then exports resolved values to the helper. Runtime executable/build/test invocation is recorded in runtime-handoff.md before launcher begins. If the component owner finds a genuine boundary conflict, ask the parent rather than modifying the other component's files.

All children use native Pi async execution, fresh context, explicit cwd, no nested delegation, no remote publication, no production home/port, and no human QA gate. Changes and runtime outcomes remain evidence until parent acceptance. Any workflow/provider/tooling failure stops the wave and preserves worktrees for same-protocol recovery; no silent CLI/model fallback.

## State

2026-10-16: Original Opus workflow `e1abd847-0d88-42bc-914d-22d5d02b38bd` stopped at user request; terminal stopped state and clean unchanged runtime worktree verified before replacement. Restarted native runtime via async workflow `7215faa0-1d4e-4e2b-bcda-f3e6bc94ac90`, child key `mac-observer-runtime-restart`, native `worker` / `openai-codex/gpt-6.1-sol:medium`, fresh context. Mission: `ece570f1-8c40-42d8-916b-36cee8ff0f5a`.

User model policy for this serial work: all subagents use `openai-codex/gpt-6.1-sol:medium`; on timeout or rate limit, restart through native async execution with `claude-bridge/claude-sonnet-5-5:medium`, preserving partial work and verifying prior ownership has ended. No automatic fallback for unrelated failures.

Verified the three already-provisioned, unused worktrees above are clean on their matching branches at committed main base `567652c8b43fd73c2f3fe4c0e1d2afa03d63d2f9`, with both approved planning documents present. No active fleet/runner was found before launch; no existing worker workspace was overwritten. Runtime is the only launched writer; launcher and integration trees remain idle. Parent owns shared bookkeeping; runtime writes only its assigned tree and handoff.

Runtime component completed: implementation `fc7fe0b`, handoff tip `d827920`. Reported 10 native tests, release build, and disposable HTTP smoke passed; no real-service/client QA claimed. Parent checked commit scope/clean state and copied runtime-handoff.md into shared WIP. Runtime owner is idle; component handoff accepted for launcher consumption, subject to final integrated review/QA.

Launcher branch fast-forwarded cleanly to `d827920`. Initial direct launch failed before child creation because mission lookup used the child worktree root rather than main; worktree verified clean, then retried through a main-rooted native workflow with explicit child cwd. Launcher now running via workflow `0e89323b-94d3-4ff7-b926-50684ad30b4d`, child key `mac-observer-lifecycle`, `worker` / `openai-codex/gpt-6.1-sol:medium`. Runtime/launcher exclusive scopes remain unchanged.

Launcher boundary decision approved: accept `OBSERVER_REACTIVATE_PERIOD_SECONDS` as an additive shared YAML key and expose observer-specific configuration through existing resolution internals (actual env > root `.env` > selected-home settings > 60). Validate observer period only for observer launch, preserving service startup for invalid observer-only values, existing rejection of other unknown YAML keys, and Chrome's existing storage behavior. No Swift YAML parser or Chrome alarm floor. Worker must cover precedence, bounds, and service regressions in tests and document the contract in its handoff; integration owner updates durable docs.

Launcher completed: implementation `af74221`, handoff tip `8750fa4`. Reported 57 service tests, typecheck/build, native suite/smoke and actual isolated helper build/start/status/idempotent start/stop passed. Parent verified clean state and component-only commit scope; copied lifecycle-handoff.md into shared WIP. Component accepted for integration consumption, pending real-product QA and independent review.

Integration tree fast-forwarded to `8750fa4`, then merged main bookkeeping cleanly. Integration/QA worker started via workflow `99463451-3ef2-45f6-97f7-68793722b041`, child key `mac-observer-integration`, native worker / `openai-codex/gpt-6.1-sol:medium`. Exclusive writes remain QA harness, task evidence/checklist/findings and durable docs; runtime/launcher product defects return to component owners. Runtime and launcher owners are idle.

Integration validation exposed a launcher stop failure: serialized service tests 56/57 pass; owned lifecycle test reports `Mac observer did not stop; ownership retained`. Default parallel test attempt earlier encountered nested npm/esbuild SIGKILL; resource contention remains a hypothesis. Evidence: `/tmp/rook-integration-evidence/service-serial.log`. Native suite/release/HTTP smoke and client checks reported passing. QA owner authorized focused diagnosis, positively-owned process cleanup, defect handoff and independent typecheck/build only; actual product QA paused pending fix.

Launcher owner revived on its exclusive component tree: run `a48cfb8b-7d9b-427e-97b6-a7d7ab468066` (continuation of `9ab5bedf-eb54-4d1a-a859-1bfaef9e3717`), gpt-6.1-sol medium. Must reproduce/fix/test/commit only launcher seam; integration tree remains read-only to component owner. Parent will integrate fix only after QA writer has checkpointed/stopped.

QA checkpoint complete at integration commit `8912566`; defect captured in `launcher-defect.md` and copied to shared WIP. Service static checks also pass. Listed candidate PIDs exited before attribution; QA sent no cleanup signals and found no remaining task processes. Integration writer is terminal/idle, ready for parent to integrate the component fix. Launcher owner received checkpoint path and precise caveats.

User checklist requirement: workers update their authorized task-local `todos.md` **as each item is completed**, with evidence, not merely at final handoff. Final checklist audit is an additional acceptance gate. Parent promptly reconciles reported checklist checkpoints into main-visible WIP; never check incomplete/blocked requirements just to close the task. This applies to the capability successor too. Component owners are now explicitly authorized to update their own worktree checklist copies; parent resolves overlap without losing completed or blocked evidence.

Launcher owner instructed to audit prior omission and maintain checkmarks continuously. QA owner revived for bounded evidence/checklist reconciliation as run `b25a2771-fa91-4346-ba2d-c982b6f7f56d`; no actual product QA until fix integration. Initial component prompts excluded shared checklist edits and parent failed to reconcile handoffs; this ownership gap is corrected.

QA checklist audit returned at commits `b73bb80` and `b54d815`: native/preparation and independently passing validation steps checked with evidence, mixed/incomplete acceptance left open. Parent mirrored `todos.md` and checkpoint `outcome.md` into main-visible WIP. QA explained it prioritized defect handoff and failed to reconcile supported component work despite authorization; it now acknowledges immediate updates are required. QA owner idle; latest retained run `b25a2771-fa91-4346-ba2d-c982b6f7f56d`.

Launcher repair still running; focused lifecycle tests including slow-log-sink shutdown regression report green, full default service suite in progress. No fix accepted/integrated yet.

Launcher repair tip `2114fb4` accepted for integrated rerun: deterministic slow-log signal-starvation red reproduced; repair `4cca4f9` plus bootstrap coverage passes focused 4/4, default and serialized full suites 59/59, static checks and actual isolated helper stop. Historical vanished-process attribution and original esbuild SIGKILL remain caveats. Parent merged repair into integration as `cf935f3`, resolved checklist-only conflicts retaining evidence-backed checks from both owners, mirrored shared todos/handoff. Launcher explanation confirms conflicting exclusive-write restriction plus missing structured progress deltas; parent owns correcting that dispatch ambiguity.

QA resumed as `e646da43-71b7-4ab1-96d0-f3f720cbf174`, gpt-6.1-sol medium, to rerun integrated validation and finish actual product QA/docs/findings. Update checkmarks continuously and mirror meaningful checkpoints. Next trigger: QA progress/completion/attention, then fresh read-only review, accepted local integration/archive and immediate capabilities dispatch. After accepted observer integration/archive, immediately provision and launch mac-capabilities. No capabilities worker is running during awareness work.
