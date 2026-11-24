# Task execution: Injectable WebMCP polyfill support

Official task: TASKS/KANBAN/injectable-webmcp-polyfill.md
Planning directory: `TASKS/WIP/2026-11-23-injectable-webmcp-polyfill/`
Branch: `injectable-webmcp-polyfill`
Worktree: `<repo>/.worktrees/injectable-webmcp-polyfill`
Base commit: git merge-base main HEAD at dispatch

## Checklist

- [x] Agree scope from existing card/conversation; user authorized starting implementation without more questions if scope sufficient.
- [ ] Orchestrator: commit planning and move to dated WIP, create branch/worktree from latest main commit preserving unrelated uncommitted changes, launch Sonnet medium worker.
- [ ] Worker: report cwd/branch, read AGENTS.md, brainstorm, plan, relevant PRODUCT/ARCHITECTURE and injector tests/code; do not create worktree.
- [ ] Research current upstream W3C polyfill artifact/API/license. Choose pinned compatible version, document provenance/integrity/license. Bundle locally as MV3 extension code; never runtime-download scripts. Escalate security/packaging incompatibility rather than weakening CSP or inventing replacement standard.
- [ ] TDD for absent context, native context, page polyfill, malformed existing context, concurrent packages, repeat activations, and navigation/document change.
- [ ] Implement idempotent fallback setup before package registration in exact MAIN-world target document only when packages need it. Preserve existing context/tool registrations, retries, AbortSignal cleanup and marker semantics. No broad permissions or changes to unrelated pages. Diagnostics contain no script/tool contents or credentials.
- [ ] Preserve post-install reconcile seam. Coordinate with relay worker via parent: do not edit webmcp-*.ts, worker.ts, service/gateway/client, relay docs or shared fixtures. Injector files, fallback asset/build packaging and new injection-specific tests/docs are owned here. Ask parent before conflicting shared files.
- [ ] Build/typecheck/test Chrome extension, include browser tests with native WebMCP disabled. Verify absence of unexpected manifest permission/CSP changes and runtime fetches.
- [ ] Independent product QA with actual unpacked extension and isolated Chrome profile/service home/nonproduction port: native disabled, injected fixture gets context and tools, execute from page consumer, repeat activation doesn't duplicate, multiple packages share fallback, reload/navigation resets safely, preexisting native/page context preserved. Operate differently from automated tests; record exact steps/results.
- [ ] After relay bridge available, validate real agent HTTP -> service -> relay -> injected-polyfill tool execution and disconnect cleanup in combined isolated build. If dependency not available record awaiting integration QA, not completed end-to-end.
- [ ] Update injection-specific docs and docs/rook-setup.md with focused additive instructions only; coordinate shared doc edits. Follow changed setup. Record checks/product observations, commands, dependency and remaining limitations in outcome.md.
- [ ] Commit assigned branch; report to orchestrator. Do not merge/archive/delete worktree/push. No child delegation without authorization.

## Boundaries

No injector arbitrary-text CSP fallback, polyfill consumption relay refactor, multi-tab, general DB removal, MCP server, or notices. Main checkout stays untouched. Subagents use Sonnet medium or gpt-6.1-sol low; automatically hand off to the other on token/quota exhaustion, preserving partial work and single-writer ownership.
