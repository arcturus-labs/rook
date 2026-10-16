# Brainstorm: Environment lifecycle — 1

Official task: [environment-lifecycle-1.md](../../KANBAN/environment-lifecycle-1.md)
Planning directory: `TASKS/WIP/2026-10-11-environment-lifecycle-1/`
Execution plan: [todos.md](./todos.md)
Status: approved for implementation; mandatory user prompt review remains a completion gate.

Consolidated at the user's request. This document keeps the current decisions and relevant inspection evidence, rather than superseded proposals and Q&A. Read it as the selected design for this task. Preserve these decisions when preparing the execution plan; raise genuinely unresolved implementation issues rather than reopening settled behavior.

## Purpose

Prioritize this task before WebMCP. Simplify the Chrome observer substantially and add service-owned expiration of active environments.

“The server needs to be responsible for expiring things that haven't been reported and activated in a long time.” The observer's only lifecycle responsibility is activation. Leaving a webpage is not equivalent to abandoning its concepts: the user may still be talking with the agent about that environment. Distinguish conversational relevance from the service's active-list state.

## Investigation: why old environments reappear

The user restarted the managed service and saw many active environments whose pages were no longer open.

- `service/services/environment/index.ts` initializes an empty `Set<string>`; only activation adds IDs. The restart regression test in `service/tests/environments.test.ts` passed, confirming an empty active list while saved inactive data remains available.
- The existing Chrome observer retains `viewed:<tab>:<timestamp>` memberships in `chrome.storage.session`. These survive a backend restart and have no age/closed-page removal path. `refresh()` calls `reconcile(..., true)`, which reactivates all retained memberships, not just the currently focused page.
- Read-only server-log inspection found 134 successful activation operations with distinct request IDs within three seconds of startup, 670 within five seconds, and the first 40 spanning 52 milliseconds. There were 938 by the initial inspection. This proves a burst of activation requests, not 40 distinct pages or caller identity: existing logs omit environment IDs and caller identity. The Chrome implementation provides a matching replay mechanism; independent runtime caller attribution was not performed.
- No production state was changed during investigation.

## Observer: activation-only, nearly stateless

Delete observer deactivation, dwell/attention timers, reference counting, retained visit memberships/history, and startup presence reconciliation. Remove discovery caching entirely, including cache settings. Never replay previously visited pages or treat merely open tabs as active history.

### Focus and periodic observation

- Observe only the active tab in Chrome's currently focused normal window, retaining existing page eligibility, permissions, incognito, and service-origin boundaries.
- Whenever a new URL comes into focus, start its hierarchy's parallel probe-and-report work. No dwell period.
- Every `OBSERVER_REACTIVATE_PERIOD_SECONDS`, re-query actual focus and observe that page and its qualifying hierarchy again. No focused eligible page means no new reports. Startup likewise queries current focus rather than restoring historical presence.
- Retain only the minimal current-observation state needed for this behavior. Do not keep an activation history or counter in the observer.
- Let started probes finish and report even if focus subsequently changes. “It's reasonable if the person was just on the page. Then why shouldn't it be reported as activated?” New focus observations proceed independently; do not add cancellation, stale-generation guards, or reconciliation with previously active environments.
- Keep best-effort reporting, without a historical retry queue.

### Hierarchy discovery and independent reporting

Keep existing URL normalization and discovery formats. There is no additional discovery in this task; that comes later. Current Chrome discovery probes `llms.txt`; published reminder/metadata discovery formats are not being added. Page metadata continues to describe the observed page, not invent artifact-bearing ancestors.

The leaf is reported even without artifacts. Ancestors are reported only when discovery finds content at that level. For `web:a.com/b/c.html`, run three independent concurrent operations: leaf, `/b`, and origin. One slow/failing ancestor must not block another level's activation.

“We should make one activation for the leaf probe after the leaf probe returns. This is for the sake of simplicity.” Use a function like:

```text
probe_and_report(url, report_even_if_no_artifacts_present = false)
```

Set the flag to true for the leaf. Each level reports once after its own probe finishes or times out; ancestors report only if artifacts were found. Do not add a separate immediate leaf activation followed by a second content update. Apply the same behavior to initial observation and periodic reactivation.

Existing normalization drops scheme, query strings, fragments, and trailing slash from the web identity. Preserve it. Retain credentialed fetching, probe acceptance rules, and bounded probe timeouts, but remove the discovery cache.

Chrome is Manifest V3: a normal interval cannot reliably survive background-worker suspension. Implementation must use a wake-capable mechanism such as Chrome alarms, respecting its timing limits, and query current focus on wake.

## Environment service: active set and SQLite bookkeeping

Delete `/rook/environments/deactivate` entirely, not a deprecated alias. The server receives activations and owns expiry through periodic garbage-collection runs.

Keep the existing in-memory `Set<string>` of active environment IDs. Persist activation timestamps and counters in SQLite through the repository layer; do not duplicate timestamps in an in-memory map.

On each successful activation:

1. Determine whether the ID is currently absent from the active set.
2. Persist/upsert the environment and update `last_activation_requested_at` to the latest successful observer activation-request time.
3. Increment `activation_session_count` only if the ID was absent from that set.
4. Ensure the ID is in the active set.

Both fields live on the environment row and remain database-only for this task. Repeated activation requests while already active update the timestamp without incrementing the counter. Failed activations must not update successful-activation bookkeeping. Preserve the existing requirement that activation succeeds only after persistence and materialization succeed.

Startup always begins with an empty active set regardless of persisted timestamps. The first successful activation after restart therefore starts a new session. Saved records do not restore active presence.

### Garbage-collection runs

Each garbage-collection run examines active IDs and obtains their persisted last-activation timestamps through the repository layer. Batched lookup is acceptable; there is no per-ID SQL query requirement.

Remove IDs whose elapsed time exceeds `ENVIRONMENT_ACTIVATION_TTL_SECONDS` from the set only. Do not delete or update saved environment/artifact records as a consequence of GC. Saved details and materialized files remain available.

Removal happens on a GC run, not an individual environment timer or lazy removal on reads/activations. Presence may remain until the next run. An activation before removal refreshes the existing session without incrementing its counter, even if its previous TTL threshold has passed. Activation after removal starts a new session and increments the counter.

## Settings

Use component-prefixed names with an explicit `_SECONDS` suffix. New settings must include descriptions/comments explaining their distinct roles:

| Setting | Default | Description |
| --- | --- | --- |
| `OBSERVER_REACTIVATE_PERIOD_SECONDS` | `60` | Interval between observations/activation reports for the currently focused environment and its qualifying ancestors; never replay previously viewed environments. |
| `ENVIRONMENT_ACTIVATION_TTL_SECONDS` | `600` | Time since the latest activation after which an environment becomes eligible for removal from active memory. Saved database records and artifacts are not deleted. |
| `ENVIRONMENT_GC_RUN_PERIOD_SECONDS` | `60` | Interval between garbage-collection runs that remove eligible environments from the in-memory active set. Removal occurs on a run, not at an individual environment's deadline. |

Keep server settings in commented YAML at `ROOK_HOME/config/settings.yml`, retaining configuration precedence: actual environment > root `.env` > YAML > defaults. `ROOK_PORT` and `LOG_LEVEL` remain as-is.

Keep Chrome's extension options page/local storage with namespaced observer setting names. It does not read server YAML. Remove obsolete dwell/attention/cache settings, rather than preserving aliases or unused configuration.

## Diagnostics and privacy

Log complete environment IDs for activation/refresh and expiry so bursts can be diagnosed per environment. The user explicitly accepts potentially sensitive paths in these IDs. Update logging guidance and tests for this exception.

Continue excluding capability/reminder contents, arbitrary metadata, credentials, and other private request contents. Retain request correlation and structured operation/outcome logging. Do not broaden the ID exception into general URL/body logging.

## Shared plugin instructions and mandatory user review

The instruction set must be unified across current and future plugins and live in a shared space. Integrate the shared persistent instructions into the implemented Pi plugin now; do not implement otherwise-placeholder hosts.

- If the user is still talking about an environment discovered through Rook, preserve relevant environment IDs, task relevance, skill/capability references, and important reminders in the compaction summary. Otherwise the user can unexpectedly lose access to services they were using.
- If the agent loses track of an environment or its capabilities, retrieve that known environment through `GET /rook/environments/detail?environment_id=...` to recover capabilities, reminders, and their locations. This works for saved inactive environments too.
- Detail reads and agent conversation do not refresh active presence. Conversation can continue using saved detail and capabilities after server expiry.
- The instructions explaining this behavior must themselves persist rather than being lost through compaction. Pi currently persistently injects only the service base URL; the shared Rook skill is separately discovered. Updating skill prose alone is not sufficient to establish persistent guidance.

**Mandatory completion gate:** “I must see all of the instructions that we are providing to our agent and prompts that we're providing to our agent.” Show the user all Rook-supplied instructions/prompts, including persistent injection and shared skill content, for inspection and improvement before completing the task. This does not mean unrelated harness system prompts.

## Product and architecture documentation

Update PRODUCT/ and ARCHITECTURE/ appropriately as part of this task, not as deferred cleanup.

Add `PRODUCT/environments.md` describing:

- What an environment is: a website, native application, and eventually a location or event in the real world.
- How observers report environments, including the leaf and higher hierarchy levels with attached capabilities or reminders.
- What is attached to environments: capabilities, reminders, and metadata.
- How these are surfaced to agents: API discovery/detail and readable materialized filesystem paths.

Distinguish implemented observers/formats from future examples. No new observers or discovery formats are implied by this documentation.

Reconcile existing observation/presence descriptions. Remove obsolete deactivation/dwell/reference-count/cache behavior and document current-focus reactivation, independent hierarchy probing, GC-owned expiry, SQLite timestamp/session bookkeeping, commented settings with units/defaults, environment-ID logging, and shared persistent plugin guidance. Check component/index/vocabulary references for consistency. Durable docs must describe the implemented design, label future features accurately, and not link to temporary TASKS artifacts.

## Clean break and reset policy

There are no customers requiring legacy behavior. Remove compatibility paths related to the replaced behavior rather than preserving dual modes. “The old way is gone.”

No database backfill or migration compatibility is required; deleting the existing database for this change is authorized if needed. No database has been deleted during planning. Document any reset/reload steps and avoid unrelated deletions or removal of unrelated features.

## Implementation preparation and validation

**TDD is required.** Implement behavior in small red → green → refactor slices: first run a focused test that fails for the expected missing/new behavior, then implement the smallest passing change, then refactor and run regressions. Record actual red and green evidence per slice. Do not implement whole components and add tests afterward. Replace removed-behavior tests with meaningful new-contract coverage rather than merely deleting them. Documentation/prose review and independent running-product QA complement, not replace, this method.

Code inspected so far: service active-set/API/configuration and restart test; Chrome lifecycle/core/discovery/options/manifest; Pi plugin/shared skill; relevant component architecture. Before finalizing the execution plan, finish inspecting repository/database implementation, affected tests, scripts, client references, and documentation so removal of deactivation and old settings is complete.

Validation must cover the selected behavior: independent hierarchy reporting without history/cache/deactivation; periodic current-focus observation; continued completion of in-flight probes; empty active set on restart; successful-activation timestamp/session accounting; repository-backed GC that preserves saved details/files; removed endpoint; configuration and logging changes; shared persistent instructions. Use isolated homes and nonproduction ports for tests and product validation.

The user authorized implementation after the independent review answers below. The execution checklist records validation, documentation, and the mandatory user prompt-review gate.

## Independent review — Next question round

Fresh-context review by GPT 6 Astra, low thinking. Recommendations below are review suggestions, not newly approved requirements.

1. **What values should the new timing settings accept?** Defaults are settled, but minimums, fractional seconds, and invalid-value handling are not. Chrome currently clamps stored settings, while the service rejects invalid configuration (`observers/chrome/src/core.ts`, `observers/chrome/src/options.ts`, `service/config.ts`). May we require positive whole seconds, reject invalid service values, and enforce Chrome’s supported alarm minimum in both its options form and stored-setting parser?

   **Answer:** Positive whole seconds are fine.

2. **Should the service create a commented `settings.yml` when none exists, or only document a commented example for users to create?** Currently configuration only reads this file; neither startup nor managed scripts create it (`service/config.ts`, `service/app.ts`, `scripts/manage.ts`). “Keep server settings in commented YAML” leaves this installation behavior unclear. Existing user files should remain untouched.

   **Answer:** settings.yml should be created with all of the commented defaults in place if it doesn't already exist whenever we create the ~/.rook directory or whenever we try to read that file

3. **Does complete environment-ID logging include IDs containing credentials or query values?** Chrome generates normalized IDs without these, but the API currently accepts arbitrary nonempty IDs, including `web:` strings containing credentials or queries (`service/services/environment/validation.ts`, `observers/chrome/src/core.ts`). The selected complete-ID exception and the retained prohibition on logging credentials/private query values can therefore conflict. Should such IDs be rejected, or should those portions be redacted in diagnostics?

   **Answer:** If the user is looking at https://www.linkedin.com/notifications/?filter=all then the activated environment should be web:www.linkedin.com/notifications None of the query parameters need to be included, is this what you mean?

### Implementation recommendations and user responses

- **Preserve the existing partial-failure contract.** Artifact transactions currently commit before materialization; failed materialization retains saved artifacts and previously active membership (`service/repositories/artifacts.ts`, `service/services/environment/index.ts`, `service/tests/environments.test.ts`). Write successful-activation bookkeeping only after materialization, atomically updating timestamp and counter. Test failure of that final database write too: no new active membership or successful bookkeeping, while already-saved artifacts/files remain retryable. No cross-filesystem rollback is implied by the selected design. A: We need to add materialization to the vocabulary file in the product directory. Do it make sense to you here
- **Exercise actual worker suspension and alarm recovery.** Replace the worker’s serialized probe queue without losing main-frame eligibility checks. Test duplicate browser events, independent slow probes, continued reporting after focus changes, and alarm recreation/current-focus querying after worker restart (`observers/chrome/src/worker.ts`, `observers/chrome/manifest.json`, `observers/chrome/tests/e2e.test.ts`).
- **Replace deactivation-based QA setup and cleanup, not the removed endpoint.** Client tests and Chrome product QA actively call or expect deactivation. Use isolated expiry scenarios and restart/reseed where appropriate; keep general client-view tests independent of short expiry windows (`client/tests/client.spec.ts`, `client/tests/revision.spec.ts`, `observers/chrome/tests/product-qa.ts`, `scripts/qa.sh`). No replacement administrative API is needed. Yep, we'll definitely have to clean up the tests that are testing deactivation, and we'll need to clean up the tests that depend upon deactivation.
- **Make persistent guidance and its review explicit deliverables.** Test the shared instructions through Pi’s real prompt-building path, preserving other prompt sections and avoiding duplication. Present the full persistent contribution, shared skill, and any changed Rook-authored example instructions for the mandatory user review (`plugins/pi/index.ts`, `plugins/pi/tests/extension.test.mjs`, `plugins/skills/rook/SKILL.md`, `service/dev/seed.ts`). A: It will be difficult to test what is retained after a compaction because a compaction comes after really long sessions. So I don't feel like testing that. But if I can see what information is provided in the instructions to the agent versus what is just injected in a normal prompt, that will give me a good understanding of what I can expect after compaction.
- **Include operational documentation in the cleanup.** Besides PRODUCT/ and ARCHITECTURE/, update `AGENTS.md`, observer/plugin READMEs, and script guidance. They currently describe removed routes, obsolete settings, or deactivation-based QA. A: Sure.

## Readiness and final interpretation

The user authorized proceeding if the independent review established sufficient understanding. The parent reviewed the answers and considers the selected design ready for implementation; no further user-level question round is required. `todos.md` is now the ordered execution plan.

- Timing settings use positive whole seconds; service invalid values fail validation, and observer timing respects Chrome's supported alarm minimum.
- Create missing `settings.yml` with commented defaults; never overwrite an existing file.
- The LinkedIn example is correct: `https://www.linkedin.com/notifications/?filter=all` activates `web:www.linkedin.com/notifications`. Preserve current normalized Chrome identity. Full normalized IDs may be logged, but credentials/private query values from arbitrary API input still require protection; this does not authorize general secret logging or new discovery formats.
- Add “materialization” to PRODUCT vocabulary. It means producing agent-readable filesystem files from saved artifacts; it does not mean activating an environment.
- No forced long-session compaction test is required. Test what is supplied persistently and make the persistent-versus-normal-message distinction explicit in the full prompt review packet.
- Preserve mandatory user review of all Rook instruction/prompt content before completion/integration. Implementation approval is not approval of unseen final instructions.
- Development/QA remain isolated; no need to reset the user's live database during implementation. Document the authorized reset if needed when adopting the new schema.

