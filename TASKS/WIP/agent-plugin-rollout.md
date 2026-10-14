# Serial Rook agent-plugin rollout

Operator authorization (2026-10-14): skip interactive brainstorming; orchestrator writes plans and runs background implementation workers, one task at a time through real-agent fixture QA, local merge, archive and cleanup. No remote push/publication. No say or audible updates until user explicitly lifts the meeting restriction.

Order:
1. codex-plugin-1 — DONE: merged 191c47f, archived COMPLETE/codex-plugin-1, worktree/branch removed. CLI live proof passed; desktop local Codex supported but unverified; host cross-event duplicate context documented.
2. claude-code-plugin-1 — DONE: merged 01e9d2c, archived COMPLETE/claude-code-plugin-1, worktree/branch removed. Real Claude fixture/resume/native compact/outage proof passed; clear component-tested, model summary fidelity not guaranteed.
3. omp-opencode-plugins-1 — OMP then OpenCode v2 native adapter slices.

All cards and task brainstorm/todos are committed before dispatch. Parent provisions each worktree from clean committed main only after the preceding task completes and its owned worktree/branch/processes are removed. Workers verify branch/path, implement and validate in assigned worktrees, produce outcome/live-QA evidence and commit. Parent reviews actual diff and evidence, runs relevant checks, merges locally, archives flat to COMPLETE, cleans and dispatches next without asking for a new approval. Concrete failed QA must be fixed or recorded blocked, not claimed successful. Preserve unrelated discovery-gate task/worktree (manual QA pending).

Live proof: actual installed target host, fresh context, plugin enabled, task-only prompt asks to check environments and use relevant fixture; agent discovers facts/actions via Rook. A real observed fixture llms.txt meets acceptance; WebMCP query/status change is stronger optional proof. Never plant expected answers or returned materialized paths in user prompts. Use background/headless isolated browser/service/fixture processes; do not interrupt the meeting with normal browser/app focus or modify production/normal host settings. Temporary explicit narrowly scoped host config/permissions for fixture QA allowed; no credential export or persistent auth changes.

Continuation trigger: native worker completion/attention notification. Parent finishes each task's integration/cleanup, then launches next from a freshly provisioned worktree. Current step/run/commit/QA/cleanup recorded in official task card. This rollout note remains until the queue finishes, then archive with the last task.
