# Task execution: Rook client — 1

Official task: [rook-client-1](../../KANBAN/rook-client-1.md)
Planning directory: `TASKS/WIP/rook-client-1/`
Worker/session: implementation worker (Pi)
Worktree: `.worktrees/rook-client-1` (orchestrator provisions before dispatch)
Branch: `rook-client-1`
Base commit: 62a887c2b4b40f16eb66fd4d96f8b95534fd7972

Preserve user answers in [brainstorm.md](brainstorm.md); later answers supersede earlier proposals. Check off progress with ` ~ short update`. No implementation or merge until the applicable gates below pass.

## Planning and dispatch

- [x] Complete brainstorming and obtain permission to populate this plan. ~ User approved after Round 4.
- [x] Review project instructions, PRODUCT/, ARCHITECTURE/, current API shapes, and all task planning documents; reconcile authoritative documentation with agreed behavior.
- [ ] Before dispatch, inspect outstanding changes and verify clean, committed main including planning documents; do not blindly include unrelated work.
- [ ] Orchestrator provisions the named worktree/branch, records base commit and worker identity, and verifies the Pi harness can launch into a pre-created worktree using harmless dummy work before real dispatch.
- [x] Worker verifies assigned cwd/branch, reviews scope, and stops if isolation is wrong. Workers never create worktrees.

## Implementation — test-driven vertical slices

For each slice, write the behavior test first, run it and record its expected failure, implement the minimum passing behavior, then refactor and rerun. Preserve red/green evidence; tests added after implementation do not satisfy the agreed TDD process.

### 1. Service configuration and browser entry point

- [x] Test then change default port to 7665; move all four environment routes under `/rook`. Remove old routes rather than retaining compatibility code.
- [x] Test then implement settings precedence: actual environment > project-root `.env` > `ROOK_HOME/config/settings.yml` > defaults. Resolve ROOK_HOME before looking up YAML; do not add ROOK_ROOT. Preserve existing home expansion and config validation. Document supported settings and invalid-config errors.
- [x] Scaffold Vite + React + TypeScript + React Router + Tailwind in `client/`; use plain fetch with a typed API boundary, no full-stack or data-fetching framework.
- [x] Serve built `client/dist/` through Fastify at `/rook/client/`, including direct navigation/refresh on nested client routes. Keep API 404s distinct from the client HTML fallback. Ignore build artifacts.
- [x] Keep browser API requests same-origin. If Vite is used for hot reload, configure its proxy from the same resolved service settings; never expose server secrets in the bundle. ~ Only Fastify-served builds used; no Vite dev server/proxy introduced.

### 2. Repeatable startup and safe example data

- [x] Test then add root `scripts/run.sh`: install missing project dependencies, build when needed, start services in the background, and reuse only verified managed instances. Honor ROOK_HOME/ROOK_PORT and `.env` without overwriting existing environment variables; do not force dev or production mode.
- [x] Implement `scripts/run.sh stop` with ownership checks: stop only the selected managed instance, never arbitrary processes on an occupied port. Handle stale process records, startup errors, readiness, and useful log locations. Support separate worktrees/instances with distinct homes and ports.
- [x] Add `scripts/seed.sh` backed by development-only code/fixtures in `service/dev/`; keep seed code out of production startup. Seed 2–3 representative environments with skills containing multiple files, llms.txt, reminders, and metadata through the activation API.
- [x] Auto-create and gitignore `.rook-dev/` and `.rook-demo/` when selected; use temporary homes for tests. Document explicit home and nonproduction port examples.
- [x] Test seed refusal when the resolved home is `~/.rook` OR the port is 7665, including equivalent normalized home paths. Explain that production cannot be seeded. Verify recorded managed-server identity/home/port; refuse uncertain or unrelated instances. Never clear production data.
- [x] Add terse `scripts/README.md`, update it with each script change, and point project AGENTS.md at it. Document repeat seeding, startup, stop, logs, and configuration.

### 3. Active-environment list

- [x] Write tests then implement an active-only list using `/rook/environments?active=true&inactive=false`, environment IDs, capability-type labels/counts, and links to detail pages.
- [x] Poll every five seconds without clearing the view, flicker, or unnecessary no-change updates. Use stable IDs; prevent overlapping requests and clean up polling when leaving the page.
- [x] Test initial loading, successful empty state (“No active environments”), and connection failure. Keep previous successful data on failure and show an error banner; no separate stale marker. Clear the banner on successful recovery.

### 4. Environment and capability inspection

- [x] Write tests then implement environment detail using the existing full-detail endpoint, with grouped capabilities, reminders, and metadata. Do not implement the deferred per-capability endpoint.
- [x] Link each capability to its detail view with back navigation. Show all relevant returned fields without reading SQLite or local files directly from the browser.
- [x] Render skill file paths as individually expandable accordions with scrollable plain-text contents; include the skill header and exposed paths. Render full llms.txt and reminder text, and formatted metadata JSON. Treat supplied content as text, never executable HTML.
- [x] Load details on navigation only; no detail polling or refresh button. Missing environments and failed requests show an obvious error banner and a route back to the list.
- [x] Use a clean light design, restrained colors, readable spacing, clear headings, and monospace paths/content. No theme switcher, editing, approval controls, search, or activity history.
- [x] Use native semantic HTML, explicit labels, unique accessible names, meaningful headings/landmarks, and state attributes such as aria-expanded/aria-current. Add stable test IDs where useful; Playwright locator preference is role → label → text → test ID, not brittle selectors or coordinates.

### 5. Diagnostics

- [x] Follow existing ARCHITECTURE/logging.md server standards and Pino facilities; do not introduce another server logger.
- [x] Use sparse browser Console diagnostics for API/rendering failures with operation/status/request ID where available. Show friendly UI errors without logging capability/reminder contents, metadata, secrets, or sensitive URLs.
- [x] Test that repeated polling failures do not flood logs; record initial failure and recovery. No browser-log upload service. Document how to correlate client and server diagnostics.

## Validation and independent product QA

- [x] Run service tests, typecheck/build, client checks, and script lifecycle/config/seed-safety tests; record exact commands and results.
- [x] Add and run Playwright tests against a real isolated service and seeded data: list → environment → capability; every content type and accordion; direct links, back navigation, empty and error states.
- [x] Exercise actual activation/deactivation while the list is open; verify five-second updates and no-change stability. Stop/restart the server to verify retained rows, error banner, recovery, and the established restart behavior (active set clears).
- [ ] Verify two isolated instances cannot accidentally stop or seed each other, and no validation touches the normal production home or port. ~ Isolation passed; safety incident: a case-alias red regression created only an empty ~/.rook/run, then refused seed. Supervisor authorized rmdir cleanup; no DB/files/port touched, parent directory metadata changed. All guard regressions now use simulated temporary HOME; see evidence/README.md. The original no-touch requirement was not fully met during development.
- [x] Independently operate the running product, inspect layout and console/server diagnostics, and record evidence separately from unit tests. Mark blocked if required product QA cannot be performed.

## Required user approval — before merge

- [x] Worker supplies the orchestrator with exact worktree/commit, isolated home/port, startup/stop commands, working URL, seed state, logs, QA evidence, and concise click-by-click walkthrough with expected observations.
- [ ] Orchestrator starts/verifies the isolated demo, opens `/rook/client/`, and tells the user what to click and watch for on list/detail/capability screens. Keep the demo available while they inspect it.
- [ ] Wait for explicit user approval. Relay feedback to the worker; worker fixes and revalidates, then orchestrator presents changes for approval again. No merge based only on automated checks or worker assurance.

## Integration and completion

- [x] Update terse authoritative architecture, current API examples, root/project instructions, and runnable walkthroughs for the agreed routes, configuration, scripts, UI, and logging. Preserve historical evidence as historical; correct active instructions. Keep deferred work in future cards.
- [ ] Sync current main, resolve conflicts, and repeat affected validation; re-present any material post-approval UI changes.
- [ ] After user approval and passing checks, integrate locally without pushing. Record outcome with evidence, limitations, and reproducible hands-on walkthrough; update shared task status and move artifacts to TASKS/COMPLETE/rook-client-1.
- [ ] Stop only task-owned demo processes when finished, clean up the worker worktree, and report completion.

## Worker evidence and gate status

- Service/config first red: `evidence/01-service-red.txt`; first green: `02-service-green.txt`. Startup/seed first red/green: `03-scripts-red.txt`, `04-scripts-green.txt`.
- UI first red: `05-client-red.txt`; green: `06-client-green.txt`; direct-link, encoded-ID, case-home and dot-ID regressions have separate red/green artifacts. Exact sequence and safety incident: `evidence/README.md`.
- Final validation: `evidence/11-final-checks.txt`, `12-final-playwright.txt`. Independent live browser operation: `09-independent-qa.txt` and `qa-*.png` (desktop + narrow-screen views).
- Demo home: worktree `.rook-demo`; port 17665; public fixtures reactivated; normal production port never used. Root `scripts/README.md` contains commands.
- User show-me approval remains pending. No merge/push/worktree cleanup. Orchestrator-owned dispatch bookkeeping and later integration are intentionally unchecked here.
