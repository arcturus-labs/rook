---
type: task
status: todo
board_order: 360
created: 2026-10-14
touched: 2026-10-14
source_issue: ""
tags: [chrome-extension, discovery, agent-skills, archives]
status_history:
  - "2026-10-14 | created -> todo (distinct fast follow; waiting for single-file task)"
---

# Discover archive-based well-known agent skills

Fast follow to single-file discovery, not part of that implementation. Reuse its hierarchical index discovery and reporting to support complete multi-file skills distributed as archives. Extract resources inside the Chrome extension and report their file map through the existing activation API where compatible. Do not start implementation until the prerequisite has completed and this task's own planning is ready.

## Prerequisite and source documents

Read the preceding task's full documentation, implementation, test evidence, decisions, residual risks and outcomes—not just its summary:

- [Single-file task (while active)](well-known-agent-skills-single-file.md)
- [Single-file WIP directory](../WIP/well-known-agent-skills-single-file/)
- [Brainstorm (while active)](../WIP/well-known-agent-skills-single-file/brainstorm.md)
- [Todos (while active)](../WIP/well-known-agent-skills-single-file/todos.md)
- [Completed task and artifacts](../COMPLETE/well-known-agent-skills-single-file/)
- [Completed task card](../COMPLETE/well-known-agent-skills-single-file/well-known-agent-skills-single-file.md)
- [Outcome and reproducible QA](../COMPLETE/well-known-agent-skills-single-file/outcome.md)

Active links intentionally become superseded by the completed paths when the prerequisite is archived; update them at handoff.

## Ordered startup to-do list

- [ ] **First: investigate all documentation and outcomes from the single-file task linked above**, including its WIP or completed planning directory, task card, outcome, actual changes and tests. Confirm the prerequisite has completed; carry forward its contracts and limitations.
- [ ] After reading that material, perform any additional research needed: current discovery RFC, real publisher archives, ZIP/tar.gz browser libraries, MV3 bundling/CSP, extraction safety and binary-resource compatibility.
- [ ] Create this task's own `TASKS/WIP/well-known-agent-skills-archives/brainstorm.md`, recording the prior-task learnings, research, proposed behavior, unanswered questions, acceptance criteria and QA plan.
- [ ] Create this task's own `TASKS/WIP/well-known-agent-skills-archives/todos.md` after planning resolves the questions; link both documents here. The user specifically requested that the future task's planning agent author these documents after researching its predecessor. This is a planning assignment, not permission to implement before planning is ready; the orchestrator must still provision an isolated worktree before dispatch.
- [ ] Once planning is ready, implement and validate archive discovery in its own isolated implementation task/worktree; keep progress and results visible.

## Requirements to carry into planning

- Support ZIP and tar.gz multi-file skills (`type: archive`); select browser-compatible bundled code, not server-side extraction or remote executable code.
- Verify the raw downloaded archive's SHA-256 against its discovery-index digest **before extraction**. The v0.2.0 convention requires the digest; do not invent a different checksum or silently accept unverified archives. The check covers the archive bytes, not an ad hoc hash of extracted files.
- Preserve SKILL.md plus supporting scripts, references and assets; extraction must never execute scripts.
- Reject traversal, absolute/unsafe paths, dangerous links, duplicate/case/Unicode path collisions and file/directory conflicts. Bound compressed bytes, unpacked bytes, file counts, compression ratios, deadlines and concurrent work to defend against archive bombs.
- Resolve binary files explicitly: the current service accepts UTF-8 text file maps only. Do not silently corrupt, base64-wrap as text, omit required binary resources or expand the service schema without a documented scope decision.
- Respect the service's 1 MiB serialized request limit, existing browser site permissions and credential boundaries, and the predecessor's per-level failure isolation and leaf reporting guarantees.
- Keep archives a module/extension of shared discovery, not a duplicate observer or Old Rook scouting subsystem.
- Add deterministic archive safety/integrity tests and isolated browser-to-service QA with multi-file resource inspection. Record reproducible outcomes and remaining exclusions.
- Worker owns task-driven, test-first implementation and updates PRODUCT/ and ARCHITECTURE/ at task completion to describe actual implemented behavior. These final documentation updates are the worker's responsibility, not the orchestrator's.

## References

- [Cloudflare discovery RFC](https://github.com/cloudflare/agent-skills-discovery-rfc)
- [Agent Skills format](https://agentskills.io/specification)
- [Evil Martians publishing guide](https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index)
- Existing contracts: [external observers](../../ARCHITECTURE/external-observers.md), [environment API](../../ARCHITECTURE/environment-service.md), [artifact service](../../ARCHITECTURE/artifact-service.md).

## Status

Not dispatched. Waiting for single-file implementation and outcomes, then task-owned research and planning. No archive library or binary-storage policy has been selected yet.
