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

Provisioning pending. Record base SHA and actual run identity here after successful launch. Parent records state on the official card and uses native completion to review/integrate/provision the successor. No capabilities worker is running during awareness work.
