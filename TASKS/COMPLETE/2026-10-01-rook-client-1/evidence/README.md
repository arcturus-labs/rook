# Implementation evidence

Initial isolation: assigned cwd/branch `rook-client-1`, clean HEAD `62a887c2b4b40f16eb66fd4d96f8b95534fd7972`.

## Test-first sequence

1. `01-service-red.txt`: changed route expectations and added configuration/hosting tests before implementation; failures include missing config precedence, old route locations and absent SPA hosting. `02-service-green.txt`: 11 service tests passed after implementation; typecheck/build also passed.
2. `03-scripts-red.txt`: lifecycle/seed test ran before scripts existed (ENOENT). `04-scripts-green.txt`: lifecycle, repeat seed, two-instance ownership, stale records and occupied-port checks passed after implementation.
3. `05-client-red.txt`: four real-service Playwright journeys failed against the initial placeholder React page before feature implementation. `06-client-green.txt`: implemented list/details/content/diagnostics passed; two extra hardening tests were added after the core implementation (not claimed as preimplementation red).
4. `07-deep-link-red.txt`: expanded regression reproduces encoded slash handling on server direct links; service green in `08-all-service-green.txt` after fix.
5. `10-encoded-id-red.txt`: browser test reproduced React Router conflating literal `%2F` and `/`. Fixed by decoding the raw URL segment exactly once. Final green below.
6. `13-case-home-red.txt`: production-home case-alias regression exposed safety gap (incident below). `14-isolated-case-home-red.txt` reproduces with simulated temporary HOME. `15-isolated-case-home-green.txt`: case-folded guard and no-directory-created assertions pass.
7. `16-dot-id-red.txt`: valid IDs `.` and `..` normalized away by browser navigation. `17-dot-id-green.txt`: fixed with an `id-` prefix on encoded URL segments.
8. `18-accessible-names-red.txt`: same-named observer/personal capability links were ambiguous. Added path-qualified accessible names (visible labels unchanged); final Playwright green below.
9. Final reruns: `11-final-checks.txt` (12 service tests, service+script typecheck, service build, client typecheck/build, diff whitespace); `12-final-playwright.txt` (8 Chromium tests, all against actual isolated service, including live stop/restart).

Commands: `cd service && npm test && npm run typecheck && npm run build`; `cd client && npm run typecheck && npm run build`; root `scripts/qa.sh`. Focused red commands used `npx tsx --test tests/<source>.test.ts` and `scripts/qa.sh -g 'encoded environment'`. Red failures are intentional evidence, not remaining failures. Vite prints harmless React Router `use client` directive warnings while producing successful builds.

## Independent live QA

A separate Chromium session operated the managed demo (not the test runner), using semantic links and accordions, reading reminders/metadata/llms.txt, opening/reloading details, and checking errors. Accessibility trees and diagnostics: `09-independent-qa.txt`; screenshots: `qa-list.png`, `qa-environment.png`, `qa-skill.png`, `qa-mobile.png`. Images visually reviewed: light layout, readable content/paths, native expandable files, no 390px viewport overflow. Browser request-ID diagnosis matched a real backend 404 log without payload/URL logging. Automated journeys separately cover live activation/deactivation, stable no-change DOM/focus, sparse outage logs, retained rows and restart empty-active-set recovery.

## Safety incident (disclosed; cleaned)

At 2026-10-06 16:13:10 local, an extra red regression invoked seed with actual `~/.ROOK` on case-insensitive macOS. `realpath` preserves spelling; the guard missed the alias. Seed refused for lack of managed identity **before any API activation**, but created an empty `~/.rook/run` directory. Actual `~/.rook` pre-existed (birth 2026-06-22); the new empty `run` directory's birth matched the regression time. No SQLite/artifact/data files changed; production port 7665 was never contacted or bound.

Supervisor explicitly authorized only `rmdir` of this newly created empty directory, after confirming empty/not symlink. That exact cleanup succeeded. Parent `~/.rook` directory metadata was necessarily changed; the original no-touch validation requirement was therefore not fully met during development. No attempt was made to alter timestamps or existing production files.

Regression suite now sets child `HOME` to a temporary simulated user directory for **all** production guards. It covers normalized paths, symlink ancestors, case aliases and port 7665, and asserts refused seeds create neither `.rook`, `.ROOK`, nor the destination home. The guard case-folds canonical paths before any runtime-directory writes (conservatively also refuses case-only variants on case-sensitive systems).

## Approval boundary

Demo remains running with three public fixtures at `http://127.0.0.1:17665/rook/client/`, worktree `.rook-demo`. User show-me approval and independent review remain required; no merge, push or worktree cleanup performed.
