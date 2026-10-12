# Outcome: Environment lifecycle — 1

Task: [environment-lifecycle-1](environment-lifecycle-1.md)
Completed: 2026-10-12
Worker: retained-context `worker` (all stages in series in one worktree/session)

## Result

Service-owned expiry of active environments with no observer deactivation.
The service keeps an in-memory active-ID set, persists
`last_activation_requested_at` / `activation_session_count` per environment row
(schema v2, no backfill), and runs repository-backed GC (TTL 600s, period 60s).
The Chrome observer is activation-only: independent per-level probe-and-report,
wake-capable alarm re-observation, no history/cache/deactivation. The deactivation
route is deleted. Shared Rook instructions (`plugins/rook-instructions.md`) are
injected verbatim into Pi's persistent prompt section with compaction-retention
and known-ID recovery guidance. User-visible outcome: environments leave the
active list on expiry/restart while saved detail/files stay recoverable; agents
keep relevant context through compaction.

## Decisions and artifacts

- Clean break, no compatibility code; v1 databases rejected with explicit reset
  guidance (startup never deletes). Rationale and slices in [brainstorm](WIP/brainstorm.md).
- Observer keeps no presence/history; conversational relevance is an agent
  concern. Review-fix and prompt-tour rounds in [observer evidence](WIP/observer-evidence.md)
  and the [review packet](WIP/agent-instructions-review.md) (user-approved).
- Checklist and evidence: [todos](WIP/todos.md); service/observer/integration
  evidence alongside.
- Commits: 3f24a2c service, d961cc6 observer, 0913dea plugins, 6965ffa
  integration, c0dbbb0 + 3e235f5 review fixes, baa0911 + 41d7957 prompt tour,
  e118b74 main sync.

## Validation

Service 22/22, observer 25/25 (incl. real-service e2e), Pi extension 1/1,
client Playwright 12/12 via scripts/qa.sh, isolated running-product QA
(activation, restart emptiness, GC expiry, session counts, log redaction).
All suites/typechecks/builds re-ran green after the main sync. Production
`~/.rook`/7665 untouched throughout.
