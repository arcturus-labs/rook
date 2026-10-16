# Mac observer integration — blocked checkpoint

Integration started at clean `429cb73` on branch `mac-observer` in the assigned `.worktrees/mac-observer`. Read project instructions, task/WIP, capability successor checklist, product/architecture and existing QA scripts. No component behavior edits.

Validation and exact commands/results are recorded in [launcher defect](launcher-defect.md). Native tests/release build/HTTP smoke, client install/typecheck/build/browser install and service static checks passed. Default full service tests failed (55/57), and the single approved serialized retry failed (56/57) at owned launcher stop. Stop failure requires component-owner repair; actual real-service/Finder/Notes/third-app/browser product QA has **not run**. No fixture smoke is claimed as real-service proof. Lock/sleep on the actual OS is unverified.

Toolchain: macOS 27.0.1 / 26A434, arm64, Node 26.4.0, Apple Swift 6.3.2, target arm64-apple-macosx28.0.

## Hands-on walkthrough

Not yet validated: use a new temporary ROOK_HOME and free nonproduction port with matching helper/service settings, short observer period and isolated TTL/GC; start service and helper, switch Finder/Notes/third regular app without touching documents, re-query NSWorkspace frontmostApplication, and inspect the existing client list/detail. Stop both selected owned instances and restore prior focus. This is the remaining QA procedure, not a successful test report or human acceptance gate.

## Evidence and remaining work

Local logs: `/tmp/rook-integration-evidence/{native,service,service-serial,service-static,client}.log`. Durable privacy-safe failure evidence and cleanup inspection: [launcher-defect.md](launcher-defect.md). No actual product QA resources were started; no signals were sent to ambiguously identified processes. No staged files remain after checkpoint commit.

Product/architecture corrections, capabilities-findings aggregation, sections 4–5 actual-product evidence, and integration acceptance remain pending. Parent owns fresh review, final merge/archive/checklist and immediate serial capabilities dispatch after observer acceptance; this blocked checkpoint does not satisfy that gate.
