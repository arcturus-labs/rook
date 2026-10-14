# Task execution: Chrome side panel — 1

Official task: `TASKS/KANBAN/chrome-side-panel-1.md`
Planning directory: `TASKS/WIP/chrome-side-panel-1/`
Worker/session: not assigned; pre-dispatch
Worktree: `.worktrees/chrome-side-panel-1` (not provisioned; orchestrator owns provisioning)
Branch: `chrome-side-panel-1` (not provisioned)
Base commit: to be recorded at dispatch from clean, committed main

Requirements: [`TASKS/KANBAN/chrome-side-panel-1.md`](../../KANBAN/chrome-side-panel-1.md). User explicitly skipped brainstorming and requested detailed todos plus worker start. Decisions recorded below preserve behavior; the worker must not reopen user-level planning.

## User decisions

- One toolbar click opens Rook next to the current page (native Side Panel API, not page injection).
- Panel shows the current client and observer settings without another tab.
- Do not duplicate client code: reuse the existing built client UI as-is, adapting only for narrow width.
- Native Chrome Side Panel hosts views side by side in the same browser window.
- Settings remain usable when the local Rook service is unavailable, with clear outage/recovery handling.
- Ordinary observation, existing client/options entry points and normal browsing continue unchanged.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/. ~ Orchestrator reviewed existing client, extension, observer README, options page and Playwright coverage.
- [ ] Create TASKS/WIP/chrome-side-panel-1/brainstorm.md and TASKS/WIP/chrome-side-panel-1/todos.md, perform brainstorming and todo list generation, and update the paths here (orchestrator). ~ Brainstorming explicitly skipped by user; this detailed execution document is the agreed plan.
- [ ] Review all TASKS/WIP/chrome-side-panel-1 documents (worker).
- [ ] Before worker launch: verify clean, committed main; create the matching task branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [ ] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [ ] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### 1. Panel shell and toolbar behavior

- [ ] Add native Side Panel support to `observers/chrome/manifest.json`, including the necessary permission/entry and a panel page that contains navigation between the existing client UI and observer settings. Keep all current action icons, permissions, CSP behavior and content-security constraints compatible.
- [ ] Make clicking the Rook toolbar icon open the side panel beside the active webpage in the same window. Preserve sensible behavior as tabs/windows change; never steal focus, interfere with page observation, or navigate/alter the page itself.
- [ ] Add or adjust tests around manifest, toolbar behavior and panel navigation at the available unit/integration level. Browser/runtime assertions over real side-panel behavior belong in product QA instead of over-mocking Chrome APIs.

### 2. Reuse — don't duplicate — the existing client

- [ ] Host the unchanged existing Rook client implementation inside the panel; do not fork or reimplement environment/capability pages, routing, API calls, polling or diagnostics. Any panel-specific adaptation stays in the embedding shell/layout, not in duplicated client logic.
- [ ] Honor the observer-configured service origin/port and extension/network boundaries from the panel. Preserve existing request correlation, failure/recovery diagnostics and polling behavior.
- [ ] Ensure capabilities, skills, llms.txt, reminders, metadata, missing-resource states and privacy-safe error handling render exactly as today in the narrower panel. Existing client routes remain valid and behave identically.
- [ ] Add narrow-panel layout/style rules only; no visual redesign. Long IDs, capability chips, tables, file accordions, plaintext content, copy controls and breadcrumbs remain usable and readable.

### 3. Offline-capable settings in the panel

- [ ] Reuse the existing options/settings implementation inside the panel with the same storage schema, validation, minimums and behavior. No page content, titles, URLs or metadata are logged.
- [ ] Keep settings readable/editable when the Rook service is unavailable. Surface outreach/recovery status clearly, preserve current stored values, and resume normal behavior after restart or reachable service without requiring extension reload.
- [ ] Preserve standalone extension options access rather than silently removing it. Existing settings tests and validation behavior remain intact.

### 4. Regression and product behavior

- [ ] Existing observer tests, extension typecheck/build and ordinary page-observation behavior remain intact: activation, ancestor reporting, grants, exclusions, failed pages, incognito, reactivation and unreachable-service dropping work exactly as before.
- [ ] Existing client typecheck/build and relevant Playwright regressions pass, including list/detail behavior, artifact pages, diagnostics correlation, recovery and privacy expectations.
- [ ] Panel interactions never alter or interrupt observation: focus changes, tab/window navigation, panel open/close and settings updates preserve independent reporting and server-side lifecycle.

### 5. Real-Chrome product QA

- [ ] Verify in a real isolated browser profile with the locally built extension: toolbar click opens the native panel in the same window; both client and settings tabs work; narrow layouts remain legible.
- [ ] Run real browsing against an isolated Rook home/nonproduction port: focus/ancestors, settings changes, failed loads, offline service behavior and restart/recovery behave correctly through the panel.
- [ ] Document browser requirements, setup/install/reload steps, service-port handling and troubleshooting. Never touch normal `~/.rook` or port 7665.
- [ ] Show John the working panel beside a live page using the isolated service and seeded/observed environment data, reusing the existing show-me guidance for isolation and expected confirmation.

### 6. Completion and integration

- [ ] Update durable observer/product documentation with implemented panel behavior, requirements, hosting reuse, narrow layout and recovery behavior. Keep planning references out of durable docs.
- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally when ready.
- [ ] Clean up worktree.

## Dispatch prerequisites and residual risks

- WebMCP-1 section-2 backend/client chunks and this task both touch observer/client seams. Do not start overlapping browser/transport work without resolving write ownership; independent section-3 browser feasibility work remains WebMCP's next gate.
- Extension packaging/hosting details, network/CSP edge cases and panel-width rendering are bounded implementation choices. Escalate only if they alter agreed product behavior.
- Clean committed main and an orchestrator-provisioned worktree are required before dispatch.
