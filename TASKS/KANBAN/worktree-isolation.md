---
type: task
status: todo
board_order: 400
created: 2026-10-12
touched: 2026-10-12
source_issue: ""
tags: []
status_history:
  - "2026-10-12 | created -> todo"
---

# Worktree service isolation guard

A worktree checkout must never start a service that can be confused with the production instance. Today `scripts/run.sh` obeys resolved settings and does not force an isolated home/port, so running it from a worktree without overrides risks operating on the production `ROOK_HOME`/port.

## Desired outcome

Starting the service from any directory outside the canonical checkout (`/Users/johnberryman/projects/github/arcturus-labs/rook/`) requires distinct `ROOK_HOME` and `ROOK_PORT` values from production. The check belongs in the startup path so every entry point is covered.

## Planning to-dos

- [ ] Agree exact production values to compare against and how they are resolved (defaults vs. user-configured).
- [ ] Decide failure behavior: refuse startup with a clear message directing to isolated overrides.
- [ ] Cover all startup paths (run script, direct service start, QA harness) without breaking legitimate production starts from the canonical checkout.
- [ ] Add regression tests with temporary homes/ports; never touch production data in tests.

Not dispatch-ready.
