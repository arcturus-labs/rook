---
type: task
status: todo
board_order: 12000
created: 2026-10-05
touched: 2026-10-06
source_issue: ""
tags: []
status_history:
  - "2026-10-05 | created -> todo"
---

# Agent plugins — future

Rolling deferred-work placeholder; not dispatch-ready. Extract bounded numbered iterations; retain the remainder here. See [task conventions](../README.md).

Current iteration: [agent-plugins-1](agent-plugins-1.md).
Architecture: [Agent plugins](../../ARCHITECTURE/agent-plugins.md).

## Future candidates

- Additional hosts beyond the first selected plugin.
- Expanded Rook usage instructions as functionality grows.
- Teach agents to author personal capabilities and reminders for a given environment by writing to its personal directory. Coordinate with [repository-service-future](repository-service-future.md); candidate skill path: `ROOK_HOME/capabilities/<environment>/personal/<skill>/SKILL.md`. No edit/write API required.
- Host hooks presenting activations, deactivations, and state changes as user-message-like context, subject to host support and user authorization.

## Hunter Phillips idea — session fork triage

- Idea source: Hunter Phillips; recorded as an interesting direction, not an agreed design.
- Alternative to feeding environment state directly into hooks: when an environment update appears, fork the current session. The fork inherits cached context and receives an added instruction to consider the updates and decide whether any require agent attention.
- If attention is warranted, the fork repackages the relevant updates and sends them to the top-level agent; otherwise it stays quiet.
- Open questions: which hosts support cheap forks, fork lifecycle/cleanup, what counts as attention-worthy, repackage format, and how this interacts with approval boundaries.
