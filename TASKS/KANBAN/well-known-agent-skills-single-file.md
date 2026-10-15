---
type: task
status: todo
board_order: 350
created: 2026-10-14
touched: 2026-10-14
source_issue: ""
tags: [chrome-extension, discovery, agent-skills]
status_history:
  - "2026-10-14 | created -> todo (research and implementation authorized)"
---

# Discover single-file well-known agent skills hierarchically

Extend Chrome's existing hierarchical llms.txt discovery with a parallel, modular Agent Skills discovery probe. At every normalized URL level fetch `<level>/.well-known/agent-skills/index.json`, process v0.2.0 `skill-md` entries, verify their SHA-256 digests, and send ordinary skill capabilities to the existing environment activation API for that level.

The root endpoint follows Cloudflare's draft discovery convention; probing nested URL levels is Rook's deliberate extension, matching llms.txt. This task does not discover arbitrary AGENTS.md files or A2A cards.

## Acceptance criteria

- [ ] llms.txt and skills have separate probe modules under shared hierarchical coordination; WebMCP remains live-document-specific and unchanged.
- [ ] Root, intermediate and leaf discovery work independently. The leaf activates even without artifacts; ancestors activate only on a successful artifact discovery.
- [ ] Recognize the exact v0.2.0 schema URI, validate entries, resolve relative URLs against the index URL, and fetch only `skill-md` entries. Skip archives without downloading them.
- [ ] SHA-256 raw artifact bytes match the index's `sha256:<64 lowercase hex>` digest before any decoding/BOM removal. Missing/malformed digests and mismatches are rejected, not accepted unverified.
- [ ] Invalid entries, invalid frontmatter, unsupported schemas, HTML fallbacks, redirects, HTTP/network errors, missing site permission and timeouts cannot poison valid skills/llms.txt or suppress the leaf report.
- [ ] Respect Chrome host grants, configured service-origin exclusion, and credential boundaries; bound downloads, concurrency, deadlines, entry counts and serialized activation payloads (existing 1 MiB API limit).
- [ ] Existing API materializes `{type: 'skill', files: {'SKILL.md': text}}`; no new endpoint, schema, approval flow, scouting service or discovery cache.
- [ ] Deterministic tests, observer test/typecheck/build and isolated end-to-end product QA pass; document commands, results and limitations.
- [ ] Worker owns task-driven, test-first implementation and final PRODUCT/ and ARCHITECTURE/ updates to reflect the actual result; record an outcome that the archive follow-up can use. These updates are not the orchestrator's completion work.

## Planning and follow-up

- [Brainstorm](../WIP/well-known-agent-skills-single-file/brainstorm.md)
- [Execution plan](../WIP/well-known-agent-skills-single-file/todos.md)
- [Outcome (written on completion)](../COMPLETE/well-known-agent-skills-single-file/outcome.md)
- [Archive fast follow](well-known-agent-skills-archives.md)

The user explicitly authorized completing the plan and dispatching this task without another Q&A round. Archives are a distinct task, not part of this implementation. Ordinary activation retains omitted saved skills; website disappearance does not delete them.

## Dispatch

Pending orchestrator-provisioned worktree and worker launch. Only this task is authorized for immediate implementation.
