---
type: task
status: done
board_order: 360
created: 2026-10-14
touched: 2026-10-15
source_issue: ""
tags: [chrome-extension, discovery, agent-skills, archives]
status_history:
  - "2026-10-14 | created -> todo (distinct fast follow; waiting for single-file task)"
  - "2026-10-15 | todo -> in_progress (single-file complete on main; archive planning dispatched)"
  - "2026-10-15 | in_progress -> done (implemented test-first, validated with isolated QA and live smoke, merged locally to main; see outcome.md)"
---

# Discover archive-based well-known agent skills

Fast follow to single-file discovery, not part of that implementation. Reuse its hierarchical index discovery and reporting to support complete multi-file skills distributed as archives. Extract resources inside the Chrome extension and report their file map through the existing activation API where compatible. Do not start implementation until the prerequisite has completed and this task's own planning is ready.

## Prerequisite and source documents

Read the preceding task's full documentation, implementation, test evidence, decisions, residual risks and outcomes—not just its summary:

- [Completed task card](../2026-10-14-well-known-agent-skills-single-file/well-known-agent-skills-single-file.md)
- [Brainstorm](../2026-10-14-well-known-agent-skills-single-file/brainstorm.md)
- [Todos](../2026-10-14-well-known-agent-skills-single-file/todos.md)
- [Outcome and reproducible QA](../2026-10-14-well-known-agent-skills-single-file/outcome.md)
- [Completed task directory](../2026-10-14-well-known-agent-skills-single-file/)

The prerequisite is complete; the links above are final.

## Ordered startup to-do list

- [x] **First: investigate all documentation and outcomes from the single-file task linked above**, including its WIP or completed planning directory, task card, outcome, actual changes and tests. Confirm the prerequisite has completed; carry forward its contracts and limitations.
- [x] After reading that material, perform any additional research needed: current discovery RFC, real publisher archives, ZIP/tar.gz browser libraries, MV3 bundling/CSP, extraction safety and binary-resource compatibility.
- [x] Create this task's own `TASKS/WIP/2026-10-14-well-known-agent-skills-archives/brainstorm.md`, recording the prior-task learnings, research, proposed behavior, unanswered questions, acceptance criteria and QA plan.
- [x] Create this task's own `TASKS/WIP/2026-10-14-well-known-agent-skills-archives/todos.md` after planning resolves the questions; link both documents here. The user specifically requested that the future task's planning agent author these documents after researching its predecessor. This is a planning assignment, not permission to implement before planning is ready; the orchestrator must still provision an isolated worktree before dispatch.
- [x] Once planning is ready, implement and validate archive discovery in its own isolated implementation task/worktree; keep progress and results visible.

## Requirements to carry into planning

- Support ZIP and tar.gz multi-file skills (`type: archive`); select browser-compatible bundled code, not server-side extraction or remote executable code.
- Verify the raw downloaded archive's SHA-256 against its discovery-index digest **before extraction**. The v0.2.0 convention requires the digest; do not invent a different checksum or silently accept unverified archives. The check covers the archive bytes, not an ad hoc hash of extracted files.
- Preserve SKILL.md plus supporting scripts, references and assets; extraction must never execute scripts.
- Reject traversal, absolute/unsafe paths, dangerous links, duplicate/case/Unicode path collisions and file/directory conflicts. Bound compressed bytes, unpacked bytes, file counts, compression ratios, deadlines and concurrent work to defend against archive bombs.
- Resolve binary files explicitly: the current service accepts UTF-8 text file maps only. Do not silently corrupt, base64-wrap as text, omit required binary resources or expand the service schema without a documented scope decision.
- Respect the service's 1 MiB serialized request limit, existing browser site permissions and credential boundaries, and the predecessor's per-level failure isolation and leaf reporting guarantees.
- Keep archives a module/extension of shared discovery, not a duplicate observer or Old Rook scouting subsystem.
- Add deterministic archive safety/integrity tests and isolated browser-to-service QA with multi-file resource inspection. Record reproducible outcomes and remaining exclusions.
- Use https://evilmartians.com/ as the live reference/smoke site for well-known agent skills (real v0.2.0 index with skill-md plus archive entries). Deterministic local fixtures stay primary; live-site checks are supplemental smoke only, never hermetic test assertions.
- Add stub-service demos for well-known agent skills so demos and QA can exercise discovery without network access. Extend the service dev seed/stub site (see `service/dev/seed.ts`, `scripts/seed.sh`) and unify with the observer test fixture (`observers/chrome/tests/fixture.ts`) where sensible, per the BACKLOG testing-stub unification idea. Deterministic fixtures remain the hermetic path; the stub demos are for hands-on demo/QA.
- Worker owns task-driven, test-first implementation and updates PRODUCT/ and ARCHITECTURE/ at task completion to describe actual implemented behavior. These final documentation updates are the worker's responsibility, not the orchestrator's.

## References

- [Cloudflare discovery RFC](https://github.com/cloudflare/agent-skills-discovery-rfc)
- [Agent Skills format](https://agentskills.io/specification)
- [Evil Martians publishing guide](https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index)
- Existing contracts: [external observers](../../../ARCHITECTURE/external-observers.md), [environment API](../../../ARCHITECTURE/environment-service.md), [artifact service](../../../ARCHITECTURE/artifact-service.md).

## Status

Complete 2026-10-15; see the [outcome](./outcome.md). Earlier planning notes follow.

Planning complete 2026-10-15: predecessor reviewed, archive research done, [brainstorm](./brainstorm.md) and [todos](./todos.md) authored. All eight brainstorm questions confirmed with recommended defaults on 2026-10-15 (user asked to keep both tasks moving without a gate). Implementation dispatch follows on a fresh orchestrator-provisioned worktree. No code has been written.

## Dispatch

- Planning worker: native `worker`, `claude-bridge/claude-sonnet-5-5:medium`, fresh context, async.
- Worktree: main checkout (planning only; no implementation). Implementation gets its own isolated worktree later.
- Planning docs (authored, ready for review): `TASKS/WIP/2026-10-14-well-known-agent-skills-archives/brainstorm.md`, `TASKS/WIP/2026-10-14-well-known-agent-skills-archives/todos.md`.
- Implementation worker: native `worker`, `claude-bridge/claude-sonnet-5-5:medium`, fresh context, async.
- Run: `5d39e8ff-0414-4c37-bd20-da56d39cb491`.
- Mission: `f7c69066-e130-499b-9c02-4ed507e2d872`.
- Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/well-known-agent-skills-archives`.
- Branch: `well-known-agent-skills-archives`.
- Base: `100b2ca1e93dc4e835f95acfc47423f638a268b5` (clean committed main with confirmed planning).
- Worker owns test-first implementation, validation, stub demos, final PRODUCT/ and ARCHITECTURE/ updates and routine local merge to main (user authorized no-gate merge). Main checkout reserved for coordinated bookkeeping until integration.
