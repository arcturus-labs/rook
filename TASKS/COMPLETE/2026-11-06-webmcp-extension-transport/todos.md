# Execution

Official card: TASKS/COMPLETE/2026-11-06-webmcp-extension-transport/webmcp-extension-transport.md
Artifacts: TASKS/COMPLETE/2026-11-06-webmcp-extension-transport/
User-directed workflow: direct on clean main, no worker/worktree.

- [x] Inspect main, existing relay/lifecycle, Chrome guidance and QA affordances.
- [x] Add red-first regression for zero page-origin network traffic and extension stream validation/lifecycle.
- [x] Move incoming SSE into worker with document-bound Port and bounded parsing/heartbeat cleanup; preserve authorization and no replay.
- [x] Run observer tests/typecheck/build (123 passed) and service tests/typecheck/build (69 passed). Repeat real-browser transport test separately.
- [x] Independently operate public HTTPS PizzaMaker with local-network access denied using isolated real service/extension; record success/error and zero page-origin requests in outcome.md and public-site-evidence.json.
- [x] Update architecture/setup/readme/checker and verification guidance; follow affected setup steps with isolated settings.
- [x] Record outcome, stop owned QA resources, archive task and commit on main. Announce completion after commit.
- [x] Record user's explicit successful verification; stop verified leftover relay QA processes, remove orphaned relay worktree files and confirm only main remains.
