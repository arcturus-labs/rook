# Task execution: OMP and OpenCode Rook plugins

Official task: TASKS/KANBAN/omp-opencode-plugins-1.md
Planning directory: TASKS/WIP/2026-10-14-omp-opencode-plugins-1/
Worktree/branch: .worktrees/omp-opencode-plugins-1 / omp-opencode-plugins-1 (parent provisions after Claude cleanup)
Worker/base: official card at dispatch.

## Checklist

- [x] Review task plan, instructions, PRODUCT/ and ARCHITECTURE/. ~ Parent inspected current Pi and both host primary APIs; worker rereads actual merged code.
- [x] Create brainstorm.md and todos.md, complete operator-waived planning (orchestrator).
- [x] Review all WIP documents (worker).
- [x] Verify predecessors merged/cleaned and main clean/committed; provision matching worktree, verify docs, launch (orchestrator). ~ Base 4a05e2d; sequential native workers.
- [x] Verify assigned worktree/branch before task edits; never create worktrees or implement in main (worker).
- [x] Confirm scope manageable; maintain sequential exclusive ownership of OMP then OpenCode adapter slices.

### Slice 1 — OMP

- [x] Verify installed OMP version/types/runtime and native discovery/extension package contract; record why resources_discover cannot be assumed functional.
- [x] Add failing tests for native skill loading, shared-source equality/config resolution, no load-time network, prompt base preservation/idempotence, compaction guidance and cwd/path edge cases.
- [x] Implement thin native OMP extension/package with supported skill discovery and prompt/compaction hooks, using canonical sources/configuration.
- [x] Validate actual installed loader and summarization/prompt contribution (not fake host types).
- [x] Start owned isolated Rook/fixture/observer QA and run fresh real OMP with extension enabled; assert environment discovery and fixture knowledge/action through Rook from a task-only prompt.
- [x] Save separate OMP evidence, exact commands and limitations; document loading/config/refresh/diagnostics and stop owned resources.
- [x] Commit OMP slice with passing focused tests before OpenCode slice.

### Slice 2 — OpenCode

- [x] Verify installed OpenCode v2 Plugin.define, skill transform and context/compaction hook contracts; do not use v1 APIs by assumption.
- [x] Add failing tests for skill registry and request hooks, preserve unrelated context/skills, config/source equality, compaction and repeated prompts, paths/cwd and no startup networking.
- [x] Implement native v2 plugin registering canonical skill/location/lifecycle guidance, using shared helpers only where justified.
- [x] Verify actual OpenCode plugin loading/runtime/type contract and disposable config without editing normal user settings.
- [ ] Run fresh real OpenCode against observed isolated fixture with only task prompt; assert Rook list/detail/known-file use and learned llms.txt facts or WebMCP results; retain separate safe evidence.
- [ ] Test service outage/config failure/saved-ID semantics and privacy/permission boundaries as appropriate; clearly label unit versus live model coverage.
- [x] Document temporary installation/config, supported versions, diagnostics, compaction/retention guarantees and limitations.
- [x] Stop owned QA services/browser/fixture processes and remove disposable homes/profiles; commit OpenCode slice.

### Integration / closeout

- [x] Run both adapter suites/type/runtime checks plus affected shared/Pi/Codex/Claude regression tests; service checks if touched.
- [x] Update ARCHITECTURE/agent-plugins.md to reflect implemented host contracts; no unrelated audit/product fixes.
- [x] Self-review combined diff and actual evidence; sync current main, resolve conflicts, rerun affected validation.
- [x] Commit outcome.md and QA report with separate host results, commands, source references and residual limitations.
- [x] Parent independently reviews adapter/evidence and merges safe implementation locally, preserving blocked OpenCode live acceptance. ~ Merge d6c9e93; 12 plugin tests and OpenCode typecheck rerun on main passed. No push/publish.
- [ ] After working OpenCode authentication and outstanding live QA, mark done and archive card/WIP flat. ~ NOT complete; component tests are not live proof.
- [x] Parent confirms merged clean branch/resources stopped and removes task worktree/branch; record serial-queue checkpoint. ~ Ancestry/clean state/no worktree-local processes verified; task checkout/branch removed. New checkout required when live QA resumes.

## Blockers

Missing auth/host contracts or failed live QA must be explicit. Keep working on independent supported adapter slices when safe; do not label both hosts verified because one succeeded or because a unit hook test passed.

## OpenCode checkpoint

BLOCKED: existing target-host authentication failed three bounded model attempts; supervisor directed safe partial commit. Native loader/types/components passed; live fixture/recovery/compaction acceptance remains unchecked. See opencode-qa-evidence.md and outcome.md. Parent review and implementation merge/cleanup completed; archive remains pending successful OpenCode live acceptance. See official card for exact merge/test/cleanup record.
