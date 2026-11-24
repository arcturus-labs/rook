# Task execution: WebMCP observer refactor

Official task: TASKS/KANBAN/webmcp-observer-refactor.md
Planning directory: `TASKS/WIP/2026-11-23-webmcp-observer-refactor/`
Worker/session: assigned at dispatch
Worktree: `<repo>/.worktrees/webmcp-observer-refactor`
Branch: `webmcp-observer-refactor`
Base commit: committed main at dispatch (use git merge-base main HEAD)

Maintain this checklist with observed results. Read brainstorm.md for rationale. Escalate material scope/architecture ambiguities, choose and document genuinely reversible implementation details. No production data/port, remote pushes, or unrelated refactors.

## Checklist

- [x] Review current observer/gateway code and discuss requirements with user.
- [x] Create planning documents and link official card; user approved execution.
- [x] Orchestrator: move planning to dated WIP, update paths/card and commit task planning. Provision matching branch/worktree from latest main commit; unrelated uncommitted files remain untouched.
- [x] Worker: report cwd/branch/base; read AGENTS.md, this plan, brainstorm.md, PRODUCT/, ARCHITECTURE/, applicable skill references and scripts. Never create another worktree.
- [x] Inventory callers, validation, materialization, UI, fixtures, seed and tests affected by removing WebMCP from activation and durable artifacts. Keep static capabilities unchanged. Ensure preexisting saved WebMCP cannot reappear as live after restart. (Verified by inherited test "legacy SQLite webmcp rows from an earlier install are purged at startup and never reappear as live".)
- [x] TDD: updated native API and serialized metadata: source (with old-window compatibility), nullable optional fields, outputSchema, prototype getters. Never clone/send native Tool objects.
- [x] TDD: exact-registration local handles retained in owning execution context, passed through generated invocation templates/API/gateway; stale handle rejected, never re-look-up by name at execution. getTools object identity/metadata equality cannot prove registration continuity: conservatively renew/invalidate handles as needed.
- [x] Implement session-scoped in-memory tool catalog in gateway, with incremental additions/removals (updates may replace old handles), revision/session fencing and complete initial/reconnect resync. Reject stale/out-of-order updates; recover gaps via fresh session rather than silently corrupt catalog.
- [x] Observer computes diff after unavoidable browser getTools enumeration. Serialize/coalesce reads and sends so races cannot apply stale changes. Retain registration-handle safety even for same-name identical-schema re-registration.
- [x] Remove WebMCP from activate POST/PUT accepted capabilities; adjust fixtures/seeds to use supported live path where needed. Tool mutations/heartbeats/reconnects must not change presence. Preserve current successful-call presence semantics.
- [x] Stop SQLite writes/reads as authority for live WebMCP; merge live capability info into list/detail responses without persisting it. Keep generated webmcp/SKILL.md as disposable projection of current memory; remove on disconnect/release/navigation/close/final-tool removal and startup stale-file cleanup. Avoid changing unrelated authored skills or static artifacts.
- [x] TDD and implement page-provided polyfill consumption through main-world bridge plus isolated trusted relay. Keep loopback credentials/network in extension; narrow validated messages, sender/document checks, no arbitrary privileged operations. Prefer native and prevent duplicate tool advertisement. No polyfill installation or injector contract changes beyond necessary post-install refresh seam.
- [x] Cover empty→tools and tools→empty→tools; ensure late registration is rediscovered. Keep current single-owner policy; do not implement multi-tab/focus-policy task.
- [x] Keep client listing/detail consistent with ephemeral catalog: only live tools shown, removed when unavailable. No new multi-tab UI.
- [x] Update ARCHITECTURE/, observer README/SETUP/check-setup, canonical Rook instructions if needed, and docs/rook-setup.md for changed verification/usage. Follow updated setup with isolated home/port.
- [x] Run observer build/tests and real Chromium integration coverage (inspect package scripts); service npm ci/test/typecheck/build; client typecheck/build and affected QA. Record exact commands/results and any unrelated baseline failures. See [outcome.md](./outcome.md).
- [x] Independent product QA, not merely rerunning test suite: run isolated real service/extension; observe native and page-polyfilled fixture discovery, add/remove/final-remove/re-add, generated-skill HTTP invocation, same-name replacement stale-handle refusal, close/navigation/reconnect cleanup and resync, absence of WebMCP SQLite persistence, and unchanged presence from mutations. Browse client list/detail. Check privacy-safe diagnostics. Record observable outputs and reproducible start/stop commands in outcome.md; mark blocked if genuine runtime QA unavailable. See [outcome.md](./outcome.md) — ran native, polyfill and combined (with sibling injector worktree) modes, all passing.
- [x] Commit implementation on assigned branch. Report change summary, test/product evidence, risks and commit; stop for orchestrator review/integration. Do not merge main or archive/remove worktree yourself; orchestrator owns review/integration and shared status.

## Dispatch / progress

User authorized async subagent worktree implementation. Independent review/integration follows worker completion; optional user walkthrough can be offered then.
