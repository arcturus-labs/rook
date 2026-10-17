---
type: task
status: done
board_order: 1000
created: 2026-10-10
touched: 2026-10-14
source_issue: ""
tags: []
status_history:
  - "2026-10-10 | created -> todo"
  - "2026-10-12 | todo -> in_progress"
  - "2026-10-14 | in_progress -> done; synced with main, merged locally, archived"
---

# Incorporate WebMCP

## Desired outcome

A real Chrome page exposes tools that Rook discovers as one environment capability bundle, materializes as an agent skill, and lets a real Pi agent invoke through the user's live page session. Complete before [Demo — 1](../../KANBAN/youtube-demo.md).

## Agreed scope

- Persist raw WebMCP definitions, not generated skill text. One bundle is one capability; tools are not independent capabilities.
- TDD the deterministic bundle → SKILL.md/reference transformation first and show its input/output during QA.
- Add PUT `/rook/environments/activate` with modular type-specific upserts: preserve omitted artifacts, replace matching ordinary artifacts, merge WebMCP tools by name. Existing POST preserves omitted artifacts but replaces a supplied WebMCP bundle completely, allowing tool removal through full snapshots.
- Discover only the live page's tools. No ancestor WebMCP probing. Missing browser APIs mean no tools, not failed observation.
- One owner tab/document per URL using consistent existing normalized environment identity; duplicates retain ordinary observation but do not get a WebMCP script. Transfer ownership on closure/navigation.
- Page-held SSE dispatch, POST results, reconnect/backoff, heartbeat/staleness detection and privacy-safe connection diagnostics. Verify real-browser feasibility early.
- HTTP invocation by environment ID, tool name and arguments. Structured tool errors for page/tool unavailability and execution failures; no automatic action replay. Success refreshes environment presence; errors and heartbeats do not.
- Extend `dev/fixture-site/` using `agentcathq/webmcp-react`: query, visible mutation, deliberate error, dynamic tool registration/removal.
- Requested QA: real Chrome/Pi fixture walkthrough, generated-skill inspection, recovery and duplicate-tab checks, and reachable public WebMCP demos. Fixture is the deterministic gate; public sites are exploratory.

## Exclusions

Approval UX is deferred. No third-party bridge dependency, local MCP shim, Playwright execution path, background site-tool execution, resource subscriptions, or general client redesign. Retain existing transport/privacy/host-access safeguards.

## Acceptance criteria

- [x] Raw bundle persists and deterministically materializes into usable skill files, with tests and an inspectable transformation example. ~ Raw-only SQLite plus golden `SKILL.md` renderer; example under `service/tests/fixtures/webmcp/`.
- [x] POST snapshot/PUT merge behavior and modular handlers preserve unrelated and personal artifacts. ~ `service/tests/webmcp-artifacts.test.ts` and `webmcp-migration.test.ts`.
- [x] Real browser discovery and Pi invocation work through Rook; a tool visibly changes fixture UI and returns structured output. ~ [QA walkthrough](qa-walkthrough.md) step 5 plus `evidence/pi-tool-transcript.json`.
- [x] Dynamic removal, owner transfer, navigation, disconnects, unavailable pages and service restart have tested behavior without action replay. ~ Observer `webmcp-*.test.ts`, `service/tests/webmcp-transport.test.ts`, `evidence/recovery.json`.
- [x] Existing environment lifecycle, client display, observation and privacy guarantees remain intact. ~ Service 52/52, observer 32/32, `scripts/qa.sh` Playwright 16/16 including privacy regressions.
- [x] Browser prerequisites, diagnostics, limitations and reproducible QA evidence are documented; Demo — 1 is updated with the validated scenario. ~ `dev/fixture-site/README.md`, `observers/chrome/README.md`, `ARCHITECTURE/environment-service.md`, `TASKS/KANBAN/demo-1.md`.

## Planning and readiness

Archived planning directory (`TASKS/COMPLETE/2026-10-10-webmcp-1/`): [brainstorm](brainstorm.md), [execution checklist](todos.md), [prior conversation](prior-conversation.md), [outcome](outcome.md).

Brainstorming closed with user approval; execution plan written. Fresh-context GPT-6 Astra low review found no substantive unanswered questions. User authorized implementation and committing all current changes. Initial worker scope is section 1: transformation contract, renderer, tests and example; subsequent stages follow that checkpoint. Worker launched asynchronously: `c275ebe5-80b9-4056-a508-5c29233f4743`, worktree `.worktrees/webmcp-1`, branch `webmcp-1`, base `fc3e0a102bddae730d9cc0adeb1938dedd0cd547`. Scope: section 1 only; parent owns main-checkout bookkeeping. Result artifact: `/tmp/rook-webmcp-1-transform-result.md`.

Progress: section 1 committed on `webmcp-1` as `fab96a3`; worker reports 30/30 service tests plus typecheck/build passing. Review remains pending; nothing merged. User authorized continuing before their later review. Resumed worker `cd0a7837-1c7d-4997-b501-2955b00fa972` owns the next backend slice: section-2 raw persistence, modular POST/PUT, materialization and list/detail. Client UI and browser/transport work remain subsequent chunks.

That Codex run failed on a usage-limit error after leaving uncommitted partial section-2 work in the worktree. Fallback worker `390d7863-4ece-4ada-acf5-fce2fae95225` relaunched on operator-requested model `meta/muse-spark-1.3-contributor:high` as a fresh same-role handoff (resume would retain the old model contract) to inspect, finish and commit that chunk. Result artifact: `/tmp/rook-webmcp-1-persistence-result.md`.

Progress: fallback worker completed the backend chunk on `webmcp-1` as `6bac06e` (same-role fallback after the Codex usage-limit failure). It kept and committed the prior partial work after line-by-line review: modular handlers, transactional v2→v3 migration, POST complete-bundle replacement versus PUT name-based tool merge, raw-only SQLite, generated materialization, list/detail exposure, behavior docs, and real-HTTP smoke evidence. Reports 45/45 service tests plus typecheck/build passing. Worktree clean; main clean. Client UI and browser/transport work remain subsequent chunks; reviewer gate still pending before integration.

Next worker `54b96980-f2d4-48f5-b87a-a810df2d1b42` (`meta/muse-spark-1.3-contributor:high`) owned the client-display chunk on the same worktree/branch. Result artifact: `/tmp/rook-webmcp-1-client-result.md`.

Progress: client chunk completed on `webmcp-1` as `a364653` (Render WebMCP bundles in client capability views). Worker reports client typecheck/build passing, 4/4 new Playwright webmcp tests, 12/12 existing client tests unchanged, 45/45 service tests. Minimal capability-view rendering with no redesign; ordinary skill named `webmcp` stays distinct. Section 2 closed; sections 3+ (browser feasibility gate, owner lifecycle, SSE/invocation, QA) remain unstarted. Worktree clean; reviewer gate still pending before integration.

Operator authorized autonomous continuation: worker `106b4494-89cf-4bfc-82d1-83d9fb7eb095` (deepseek/deepseek-v4-pro:high) running sections 3-7 with milestone commits, ending in a photo walkthrough that it must self-review (re-capture + rework as needed). Result artifact: `/tmp/rook-webmcp-1-browser-result.md`. Hard stop if real-Chrome APIs or loopback SSE fail; no silent architecture substitution.

DeepSeek autonomous run timed out after landing the section-3 milestone (`dd85e4a`); partial transport work (SSE gateway, callTool route, transport tests) left uncommitted. Fallback worker `7b317300-45da-4df7-935b-8b91944353f3` (openai-codex/gpt-6-astra:low) scoped to sections 4-5 only, commit-then-stop. Result artifact: `/tmp/rook-webmcp-1-transport-result.md`.

Progress: sections 4-5 completed on `webmcp-1` as `a6b4690` (document-owned discovery, authenticated SSE invocation). Worker reports 51/51 service tests, 32/32 observer tests, native flagged-Chromium integration proof. Worktree clean. Sections 6-7 (full QA walkthrough, public demos, docs, integration) remain. Reviewer gate still pending.

Sections 6-7 dispatched to resumed worker `2c3baa11-81af-4477-9e04-9b202eea4a05` (same session/model): full QA, public demos, docs, Demo-1 update, photo walkthrough with mandatory self-review.

That Codex run died on its ChatGPT usage limit (~4h wait) after QA but before committing. Fallback worker `0ff67e18-da8d-439d-bddb-7e4d74f7a419` (deepseek/deepseek-v4-pro:high) launched fresh to verify no stale QA processes, re-run suspect evidence, and finish sections 6-7. Result artifact: `/tmp/rook-webmcp-1-final-result.md`.

Progress: sections 6-7 completed as `726c26f` (docs), `919b754` (invocation text + client accordion fix), `263b81c` (QA walkthrough + evidence + Demo-1 update). Worker cleaned stale sleep-interrupted processes, re-ran all validation fresh (51/51 service, 32/32 observer, 16/16 Playwright, fixture/plugin tests, typecheck/build), and committed the 12-image photo walkthrough with OCR self-review. Worktree clean. Implementation complete; reviewer gate, main-sync, merge and cleanup remain.

Landing dispatched to worker `ff8ef60b-34b2-40e2-bd18-78bf324f456c` (deepseek-flash): sync, validate, outcome record, local merge, card to COMPLETE. Worktree/branch left in place for parent audit. Result artifact: `/tmp/rook-webmcp-1-landing-result.md`.

Landing: `main` synced into `webmcp-1` as `413bb51` (bookkeeping only) and all suites/typechecks/builds re-ran green (service 52/52, observer 32/32, fixture 2/2, Playwright 16/16, Pi plugin 1/1, Node v26.4.0). Branch merged into local `main` with `--no-ff`; no remote push. Card, outcome, and planning artifacts archived to `TASKS/COMPLETE/2026-10-10-webmcp-1/`. The worktree `.worktrees/webmcp-1` and the branch were deliberately left in place for the parent's cross-task worktree audit. The operator's uncommitted `BACKLOG/GENERAL.md` and `BACKLOG/environment-service.md` notes were untouched.

The original conversation was supplied by the user and consolidated in the planning directory. Earlier candidate bridge research is historical context; the selected dependency is the site-side React toolkit, not its bridge.
