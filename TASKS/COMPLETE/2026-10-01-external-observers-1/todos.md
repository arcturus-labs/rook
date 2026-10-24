# Task execution: External observers — 1 (Chrome)

Official task: [external-observers-1](external-observers-1.md) Planning directory: `TASKS/WIP/2026-10-01-external-observers-1/` Worker/session: <assigned identity> Worktree: `<repo>/.worktrees/external-observers-1` (provisioned by orchestrator) Branch: `external-observers-1` Base commit: <committed main SHA>

Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `. Rationale lives in [brainstorm.md](brainstorm.md); do not reopen settled decisions. Escalate only when a requirement has obviously been omitted.

## Agreed shape

Unpacked Manifest V3 Chrome extension in `observers/chrome/`, plain TypeScript, libraries allowed where they keep things simple. No Mac observer, no page text or selections, no page actions, no environment- or artifact-service changes.

## Checklist

- [x] Review task plan, project instructions, PRODUCT/, and ARCHITECTURE/.
- [x] Create planning documents and perform brainstorming and todo generation (orchestrator). ~ Four rounds plus two in-chat resolutions.
- [x] Review all `TASKS/WIP/2026-10-01-external-observers-1/` documents (worker).
- [x] Before worker launch: verify clean, committed main; create the matching branch/worktree; verify planning documents in it; launch worker there (orchestrator).
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker).
- [x] Confirm the agreed scope is manageable; escalate if further decomposition is needed.

### 1. Test fixture site

- [x] Add a self-contained static fixture server used only by tests and local QA, never referenced from production code or endpoints.
  - [x] Serve a nested tree exercising the hierarchy: `llms.txt` at the root and at one nested path, with at least one intermediate level deliberately lacking one.
  - [x] Include a page whose URL is deeper than any level carrying an artifact.
  - [x] Bind an ephemeral port like `scripts/qa.sh` does; no fixed port, no production port.
  - [x] Keep the layout extensible for future artifact types (well-known agent files, A2A cards).

### 2. URL normalization and hierarchy (TDD)

- [x] Write failing tests first for normalization: lowercase scheme and host, drop default ports, drop query string and fragment, strip trailing slash so `…/project-x/` and `…/project-x` are one environment. Environment ID is `web:<normalized URL>`.
- [x] Write failing tests for ancestor enumeration: `https://example.org/project-x/doc-y` yields origin, `/project-x`, and `/project-x/doc-y`, in that order, with no duplicates.
- [x] Write failing tests for hard skips: non-`http(s)` schemes, the Rook service's own loopback origin, and incognito windows are never observed.
- [x] Implement until green.

### 3. Artifact discovery (TDD)

- [x] Define the probe abstraction: one traversal walking the hierarchy once, plus a small list of probes, each knowing its relative path and how to convert a response into a capability. Today exactly one entry for `llms.txt`; adding a type later means appending an entry, not editing the traversal.
- [x] Probe URL for each level is `<level>/llms.txt`.
- [x] Fetch from the background service worker with `fetch(url, {credentials: 'include'})` by default; honor the credentials setting to switch to `'omit'`.
- [x] Run probes in parallel; apply a per-probe timeout (default 5s) so a deep URL costs roughly one timeout total.
- [x] Skip and log responses over the size cap (default 256 KiB); never send a body that risks the service's 1 MiB JSON limit.
- [x] Cache hits and misses in `chrome.storage.session`, keyed by probe URL, with a configurable TTL (default 1 hour).

### 4. Activation lifecycle (TDD)

- [x] Dwell-based triggering: activate after the activation dwell (default 0s), deactivate after the deactivation dwell (default 10s) once focus is lost. Both configurable, both capped at 30s.
- [x] Always activate the full normalized page URL, with or without artifacts. Activate an ancestor only when its own probe found an artifact.
- [x] One `POST /rook/environments/activate` per environment ID; no batch endpoint and no service change.
- [x] Send `{environment_id, capabilities?, metadata}`; metadata is exactly `{url, title, favicon_url?}`. No reminders, no `observer`/`fetch_mode`/`discovered_at` fields, no tab or window IDs.
- [x] Reference-count active environments per environment ID, not per tab or page URL, so a shared ancestor stays active while any tab still implies it and deactivates only when the last one leaves.
- [x] Persist reference counts and pending-deactivation deadlines in `chrome.storage.session`; reconcile expired deadlines on every wake-up, since the MV3 worker is terminated after roughly 30s idle.
- [x] `POST /rook/environments/deactivate` per environment ID when its count reaches zero.
- [x] Service unavailable: attempt the call, log one diagnostic line, drop the observation, recover on the next navigation or focus event. No retry queue, no backlog replay.

### 5. Options page and settings

- [x] Standard Chrome options page backed by `chrome.storage`: activation dwell, deactivation dwell, credentials toggle, service port, cache TTL, probe timeout, size cap, denylist.
- [x] Service base URL defaults to `http://127.0.0.1:7665/rook`, port overridable to match `ROOK_PORT`.
- [x] Reject dwell values above 30s with a short inline explanation of the platform limit; clamp out-of-range stored values on read and log one diagnostic line.
- [x] User-editable denylist, empty by default, applied on top of the hard skips.
- [x] Surface a visible service-unreachable indicator.

### 6. Manifest and permissions

- [x] Manifest V3 with `<all_urls>` host permission; document in the extension README why narrower scope does not work for artifact discovery.
- [x] Declare only the permissions actually used.

### 7. Logging

- [x] Structured one-line diagnostics in the service worker console covering lifecycle, probes attempted, activations and deactivations sent, API results, and errors.
- [x] Correlate with the backend using returned `x-request-id`.
- [x] Never log page text, capability or reminder contents, or metadata. Strip query strings and fragments before logging any URL.
- [x] Verify a failed activation is diagnosable without adding ad hoc logging.

### 8. Tests and checks

- [x] Unit tests for normalization, ancestor enumeration, skips, denylist, probe selection, caching, size cap, reference counting, and dwell clamping.
- [x] Playwright end-to-end test launching Chromium with the unpacked extension against an isolated real service and the fixture site: visiting a nested fixture page activates the full URL plus only those ancestors carrying `llms.txt`, and the service lists and materializes them.
  - [x] Confirm MV3 extension loading under Playwright's persistent context early. If extension automation proves unreliable, mark the task blocked rather than substituting unit tests for product QA.
- [x] Test deactivation after the dwell window, and reference counting across two tabs sharing an ancestor.
- [x] `cd service && npm test && npm run typecheck && npm run build` stays green.
- [x] Extension typecheck and build green.

### 9. Independent product QA

- [x] Run an isolated service with a nonproduction home and port, e.g. `ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665`. Never touch `~/.rook` or port 7665.
- [x] Load the unpacked extension in a real Chrome profile and visit the fixture site. Expected: full page URL active, plus only ancestors with `llms.txt`.
- [x] Inspect SQLite directly and confirm the environments and their `llms_txt` artifacts.
- [x] Open the Rook client and confirm the same environments, capabilities, and metadata appear.
- [x] Switch away and confirm deactivation after the dwell window; confirm a shared ancestor survives while a sibling tab remains open.
- [x] Visit a real public site with an `llms.txt` and confirm activation end to end.
- [x] Stop the service, browse, and confirm the extension degrades quietly and recovers when it returns.
- [x] Verify privacy: `grep -r '<secret-marker>' ROOK_HOME/logs/ || echo redacted`, and confirm no page content or metadata in extension diagnostics.
- [x] Capture screenshots and console evidence.

### 10. Documentation

- [x] Extension README: install unpacked, configure, inspect diagnostics, and the `<all_urls>` rationale.
- [x] Reconcile `ARCHITECTURE/external-observers.md` with what was actually built.

### 11a. Show-me round 1 findings fix-ups (blocking — user confirmed 2026-10-08, see brainstorm Round 5)

Do all of these, re-run affected checks + own product QA, then return to the section 11 gate for a second show-me. Rationale lives in brainstorm Round 5 (including user UPDATEs); do not reopen settled decisions.

- [x] Skip failed/non-HTML page loads: do not observe or activate a URL whose own load failed (404, error surface, non-HTML document). Decide which `chrome.tabs` signals are reliable from the MV3 worker. Add fixture 404 page + non-HTML asset and pin with tests. ~ `tabs.status` alone has no status/MIME: `webRequest` main-frame response plus complete tab status gate observation. Unit and real Chromium tests cover 404/PDF; already-open tabs after extension reload require navigation.
- [x] Extension icons: add Rook-head icons (worker's choice, flat `rook-head.svg` recommended for 16px legibility) at 16/32/48/128 from `client/src/assets/rook/`, wire `action.default_icon` + top-level `icons` in the manifest. User vetoes at next show-me if wrong. ~ Rendered flat logo with Chromium to four PNGs; wired both manifest icon locations.
- [x] Settings rework: probe timeout becomes a code constant (remove from `Settings` and options page); rename probe cache to capability cache with default TTL 1 day; remove `sizeCap` from `Settings` and options page (fetch whole body, rely on service rejection + `http_4xx`/`x-request-id` logging as the diagnostic; keep `boundCache`'s 4 MiB session-storage hygiene bound). Update all affected tests. ~ `probeTimeoutMs=5000`, `capabilityCacheTtl=86400`, unlimited probe body, 4 MiB cache bound unchanged; tests cover >256 KiB.
- [x] Probe acceptance: capture a body as `llms.txt` ONLY when the response is a text document at that location (text-ish `Content-Type`); 404, redirect, or non-text means no capability. Worker decides redirect handling and valid artifact MIME; add fixture HTML-at-`llms.txt` + redirecting cases. ~ `redirect:'manual'`; accept `text/*` except HTML, reject redirects/errors/missing MIME; fixture and tests exercise all.
- [x] Dwell semantics rework (replaces deactivation-dwell): activate immediately on focus (activation dwell stays, default 0s). On leaving a page, compare focused duration against the attention threshold (default 10s, configurable, still capped at 30s by MV3): focused SHORTER than threshold = drive-by, deactivate; focused LONGER = keep active indefinitely. Rename `deactivationDwell` to something attention-indicative (e.g. `attentionThreshold`). OPEN QUESTION — answer with reasoning and evidence, do not unilaterally add a cap: long-viewed pages never deactivate within a session, so the active set grows all day until Chrome quit/service restart. Acceptable, or is a cap (e.g. keep N most recent) needed? ~ `attentionThreshold` and durable viewed memberships; unit + Chromium tests pass. No cap: limiting N would discard deliberately retained viewed pages; growth is unbounded by design and should be reviewed against real usage rather than chosen arbitrarily. Chrome quit alone does not deactivate: service restart resets active set.
- [x] Diagnose stuck `web:https://stripe.com` presence with console/log evidence (isolated service log + extension stored `reported` list). Propose (do not implement) a reconciliation fix; startup reconciliation against the service's active list touches the service API and is out of scope. ~ Isolated API reports stripe active; same-profile `chrome.storage.session` has no `reported` stripe or presence after reopening profile, and saved console records successful activations. Logs intentionally omit IDs, so no per-ID log correlation is possible. Orphan after session loss is consistent; propose observer-scoped service leases/ownership and startup reconciliation (avoid deactivating other observers' IDs), separate task.
- [x] Size the scheme-less identity change (`web:stripe.com/...`): confirm `environmentId()` validation, stored-row/SQLite migration, client routes, seed data, and test updates across extension + service + client. Fold in if small; if it ripples, split to a follow-up task and record in `external-observers-future`. ~ Validation accepts arbitrary well-formed IDs, client routes encode them, but seeded IDs and service/client tests rely on scheme; existing SQLite environment/artifact IDs and on-disk paths require migration, HTTP/HTTPS collision policy unresolved. Deferred explicitly to future card.
- [x] Docs: extension README gains the `<all_urls>` vs. denylist note; add a one-line description under every remaining options field; revisit the options-page connection-error banner only if reproducible from the real Options entry point. ~ README clarifies independent Chrome controls; all remaining fields described. Real extension options in Chromium e2e displayed status and inline validation without a connection banner.

### 11b. Show-me round 2 findings fix-ups (blocking — see brainstorm Round 6)

Round 6 was held directly in the previous worker's session; its turn was aborted mid-flight and it committed nothing. `HEAD` is `ae6b144`. The work below is **partially present as uncommitted working-tree changes made by that worker** — verify each item against the actual code rather than trusting this list.

Already applied in the working tree (confirm, do not redo):

- [x] `attentionThreshold` default 10s → 5s (default, `bounded`, and test).
- [x] Denylist removed from `Settings`, `observable()` signature, options page, and `core.test.ts`.
- [x] Credentials setting removed from `Settings` and options page; `discovery.ts` now hardcodes `credentials: 'include'`; test updated.
- [x] `webId()` added to `core.ts` (strips `https?://`), wired through `worker.ts` and `e2e.test.ts`.
- [x] Fixture `/project/no-file/file.pdf` replaced with `/project/no-file/notes.txt` (`text/plain`).
- [x] `options.html` rewritten to repeat the client's CSS.
- [x] Extension icons re-rendered (4 PNGs).
- [x] Startup `reconcileServicePresence()` added to `worker.ts` as the observer-scoped stuck-presence fix.

Not started or incomplete:

- [x] Finish scheme-less `web:` IDs. Scheme-ful IDs still appear in `observers/chrome/tests/product-qa.ts`, `observers/chrome/tests/e2e.test.ts`, `service/dev/seed.ts`, `client/tests/client.spec.ts`, `client/tests/revision.spec.ts`. The database may be discarded — including the so-called production database — so no migration is required.
- [x] Verify the stuck-presence fix actually clears the orphaned `web:stripe.com` entry against the running isolated service.
- [x] Fix and restart the fixture so `/html/doc` and `/redirect/doc` stop returning 404; confirm every fixture URL in the walkthrough actually serves.
- [x] Answer the user's open question: is there a good way to make the area around the Rook icon's circle transparent?
- [x] Run the full gate: extension tests, service tests, client tests, typecheck, build. None have been run since these changes.
- [x] Commit the work; nothing has been committed since `ae6b144`.
- [x] Produce the updated walkthrough the user asked for.

Round 8 correction (supersedes the erroneous Round 7 identity interpretation): the user requires scheme-less IDs. Observer, seed, service/client tests, and product QA now use `web:host/path`. All successful loaded URLs, including text/PDF and cached or in-page navigations, activate; known HTTP failures and load errors do not. The fixture was restarted at the last URL in `.rook-demo/fixture.log`; all walkthrough URLs were checked. Icons have transparent exteriors and white circle interiors. Extension/service tests and typecheck/build, isolated client QA, fresh-site checks (example.com, LinkedIn, signed-out Google Docs redirect), and isolated product QA passed. Show-me service: `ROOK_HOME=/tmp/rook-observer-showme-47s9uM ROOK_PORT=17668`, client `/rook/client/`; evidence `/tmp/rook-observer-showme-47s9uM/evidence/`. Do not treat this as user show-me or pattern-review approval.

### 11. User show-me QA gate (blocking)

Only after every check above is green and the worker's own product QA in section 9 is complete. The worker does not merge on the strength of its own QA alone.

- [x] Notify the orchestrator that the task is ready for the user to see it, and stop. Do not merge, do not clean up the worktree.
- [x] Leave the isolated service and seeded nonproduction home running, or provide the exact commands to bring them back up, so the user can drive the real product rather than read a report.
- [x] Provide a short walkthrough the user can follow directly: how to load the unpacked extension, which fixture and real pages to visit, and what to expect at each step.
- [x] Point at the concrete evidence from section 9 (screenshots, console output, SQLite contents, Rook client views).
- [x] Address whatever the user finds, then re-run the affected checks and return to this gate. ~ Three rounds: brainstorm Round 5 -> section 11a, Round 6 -> section 11b, Round 7 -> `cbe64ba`.
- [x] Record the user's explicit approval here before continuing. ~ Explicit approval given 2026-10-08 after driving the final repro: "you have my explicit approval for section 11".

### 12. Pattern review and docs reconciliation (blocking)

A final back-and-forth with the user after the work is done. The point is the patterns that actually emerged while building the first observer, which future observers will follow.

- [x] Write up the patterns that emerged in practice. ~ Captured across brainstorm Rounds 5-7 as they were decided, rather than as a separate retrospective. What the plan got wrong: deactivation dwell became an attention threshold; the probe size cap and timeout setting were removed as unnecessary configuration; the denylist and credentials toggle were removed in favour of Chrome's own site-access control; identity dropped the scheme entirely; and content type was wrongly used to gate page observation before being limited to gating probe acceptance.
- [x] Discuss that write-up with the user and agree which parts are durable product or architecture behavior versus incidental to Chrome. ~ Settled in Rounds 5-7. Durable: artifact-free surfaces are environments regardless of content type, ancestors require their own artifact, attention-based presence, reference counting, best-effort reporting, platform access control over in-app exclusion. Chrome-incidental: the MV3 30-second cap, `webRequest` main-frame records, session-storage persistence.
- [x] Update `ARCHITECTURE/external-observers.md` with the agreed architectural patterns; keep it terse and noun-based per `AGENTS.md`. ~ Chrome section rewritten: scheme-less identity, page eligibility, probe acceptance, attention lifecycle, platform-governed boundaries, presence reconciliation.
- [x] Update `PRODUCT/README.md` ("How observation works") where the agreed patterns change or sharpen the product-level description, so later observers inherit them. ~ Presence bullet reframed as attention-based; hierarchy bullet notes content type is irrelevant; access bullet points at host platform controls.
- [x] Reconcile any other architecture docs the work touched, notably the environment service boundary. ~ No service-side change shipped; the environment service boundary is unchanged. Observer-scoped ownership is recorded as future work.
- [x] Move genuinely deferred findings into `external-observers-future`. ~ Observer-scoped presence ownership and observing visible-but-unfocused pages. The scheme-less identity entry was removed because the work shipped.
- [x] Get the user's confirmation that the docs capture the patterns before merging. ~ User directed completion of section 12 and cleanup in the same instruction as the section 11 approval.

### Wrap-up

- [ ] Sync current main, resolve conflicts, and repeat relevant validation.
- [ ] Record outcome and evidence in main; update shared task state/artifacts.
- [ ] Merge locally only after both the section 11 show-me approval and the section 12 docs confirmation. No remote push.
- [ ] Clean up worktree.

## Blockers (only when truly blocked)

- <Reason, attempts, and decision/prerequisite needed; also update shared task state.>
