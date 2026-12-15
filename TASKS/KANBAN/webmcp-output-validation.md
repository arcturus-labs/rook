---
type: task
status: todo
board_order: 4453
created: 2026-12-14
touched: 2026-12-14
tags: [webmcp, validation, environment-service]
status_history:
  - "2026-12-14 | created -> todo"
---

# Validate WebMCP tool output

Chrome recommends validating a tool's output against its declared `outputSchema` before returning it to the model. Rook currently transports and structurally checks schemas but does not validate execution results. Design a bounded, privacy-safe validation and error contract without claiming that failed validation rolls back the tool's side effects.

Planning: [TASKS/PLANNING/webmcp-output-validation/](../PLANNING/webmcp-output-validation/brainstorm.md). Product behavior and implementation scope remain under discussion.
