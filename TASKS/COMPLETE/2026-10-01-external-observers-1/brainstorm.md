# Brainstorm: External observers — 1 (Chrome)

Official task: [external-observers-1](external-observers-1.md)
Planning directory: `TASKS/WIP/2026-10-01-external-observers-1/`
Execution plan: [todos.md](todos.md)
Status: planning; no implementation authorized.

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

**Terminology note.** A separate task, [artifact-rename](../../KANBAN/artifact-rename.md), renames the repository service to the **artifact service** across code and docs. Where rounds below say "repository service", read "artifact service"; the recorded wording is left as written. Expect this to surface in merge conflicts if the two tasks overlap.

## Initial user details

User instruction: start with the Chrome observer as the first external observer, using the existing `external-observers-1` and `external-observers-future` cards, and get rolling.

Task card requirements:

- Start with a basic observer under `observers/`. Chrome (and later Mac) call the same activation/deactivation API using environment identity, independent of which observer detected it.
- Chrome reports `web:<URL>` environments and discovers published capabilities (e.g. `llms.txt`, well-known agent files, A2A cards). URL granularity and formats remain open.
- Preserve useful subtype detail rather than identifying only a generic surface.
- Logging: standard platform logging (Chrome extension diagnostics) covering lifecycle, observations sent, API results, and errors. Document where to inspect logs. Never log page content, capabilities/reminders, arbitrary metadata, secrets, or sensitive URLs. Failures must be diagnosable without ad hoc logging.
- Carry deferred work into [external-observers-future](../../KANBAN/external-observers-future.md).

Demo contribution ([youtube-demo](../../KANBAN/youtube-demo.md)):

1. Visit a website with an `llms.txt` in Chrome.
2. The extension discovers it and sends an activation to the local environment service.
3. SQLite shows the environment and its `llms_txt` artifact.
4. The Rook client shows the active environment and its capabilities.
5. A Pi agent queries Rook, reports the website environment, reads the returned capability path, and uses the site's information in a useful answer.

Baseline is `llms.txt` only; well-known skill discovery is an optional extension and must not become a prerequisite.

Relevant existing behavior:

- Service API (loopback, default port 7665, all routes under `/rook`): `POST /rook/environments/activate`, `POST /rook/environments/deactivate`, `GET /rook/environments`, `GET /rook/environments/detail`. Activation takes `{environment_id, capabilities?, reminders?, metadata?}`; capabilities are `{type:'skill', files}` or `{type:'llms_txt', text}`; `reminders` is a single string; `metadata` is an object. Deactivation takes `environment_id` only.
- Active membership lives in memory and clears on restart; saved environments and materialized files persist.
- `observers/chrome/` and `observers/mac/` exist as empty scaffold directories.
- The service currently installs no CORS plugin; a Chrome extension service worker with an explicit host permission for the loopback origin can call it directly.

## Round 1 — Scope, trigger, discovery, and trust

Answer inline. Ask if a question is unclear or the options are not the real choice.

1. **Iteration scope and exclusions.** Confirm this iteration is Chrome only: an unpacked Manifest V3 extension in `observers/chrome/`, no Mac observer, no reading or reporting page text or selections, and no performing actions or page changes. Discovery is limited to published capability files. Anything you want included that I have missed?
   **Answer:** Yep, chrome only.

2. **Activation trigger and deactivation.** When exactly does an environment become active? My recommendation: activate when a tab navigates to an `http`/`https` page and when the user focuses such a tab; deactivate when that tab navigates away, closes, or when no remaining open tab points at that environment. Multiple tabs on the same environment collapse into one active environment. The alternative is to only report the single foreground tab, which would mean switching tabs constantly deactivates and reactivates. Which do you want?
   **Answer:** Activate as soon as the user has focus on a tab, but deactivate if that focus disappears within Ten seconds. Actually, let's do it with config variables. activate it after some configuration prescribed dwell time and deactivate it if the subsequent dwell time is less than whatever is in the settings. But start out with the defaults of 0 and 10 seconds, respectively.

3. **Environment identity and URL granularity.** `web:<something>` is the identity. Which parts of the URL count? Nested environments are a known future concern (`https://example.org`, `https://example.org/project-x/`, and a deeper path can each carry their own capabilities), so I recommend keeping the full path rather than collapsing to the origin. Concretely: lowercase scheme and host, drop default ports, drop query string and fragment, and treat trailing slashes as meaningful. That makes `https://example.org/project-x/` a different environment from `https://example.org/project-x`. Is that the granularity you want, and is there anything that must be normalized differently?
   **Answer:** `https://example.org/project-x/` and `https://example.org/project-x` It should be considered the same environment. The trailing slash does not matter, we need to normalize it to remove the trailing slash. If the users at a website like https://example.org/project-x/doc-y, Then typically what will happen is that entire URL is sent in as the activated environment. However, the observer is responsible for looking for attached capabilities and reminders at any level. The top level URL is activated as an environment whether or not It has any artefacts attached to it. But if the subpieces of the URL have artefacts attached, then those will be activated as their own environments. Once we've decided exactly what we want to do here, which is probably what I've stated, then we also want to make sure we update the product documents to explain a little more detail about how observation works in general, so that these same techniques can be used across all future observers It's also up to the environment service and the repository service or artifact service, whatever we're calling it now, to do their own thing with the information that comes in. For example, when https://example2.org/project-a/doc-b is activated, the environment service will want to ask the artifact service if these environments have any attached artifacts: https://example2.org and https://example2.org/project-a and https://example2.org/project-a/doc-b And if so, it will need to update it's environment state accordingly (adding the environments that have artifacts). In the future, the event service will only need to permanently persist the event The environments that have capabilities attached. Please make some corresponding notes in the event service future task.  

4. **Discovery scope for this iteration.** My recommendation for the baseline: fetch only `/llms.txt` at the environment's own origin, and treat it as the only capability type in scope. Optional follow-ups (not required for the demo): `/.well-known/` agent skill files, A2A agent cards, `AGENTS.md`. Should any of those be pulled into this iteration, and do you want discovery to consider a page's own directory in addition to the origin root?
   **Answer:** Sure, we can start out with llms.txt

5. **How discovered files are fetched.** Two options. (a) The extension's background service worker fetches `/llms.txt` with `credentials: 'omit'`, so it only ever sees publicly published content and never uses your logged-in session. (b) Fetch from inside the page, which uses your cookies and can therefore read gated content, at the cost of acting with your session. I recommend (a) for this iteration because it is predictable and easy to reason about, accepting that sites requiring login will not be discovered. Agreement, or do you want (b) for gated sites?
   **Answer:** I'm unsure yet. I need to understand more about this. If the in general, if the user is logged in, then when the observer attempts to find Attached Artifacts (skills, llms.txt, etc.) Then it needs to see whatever's available for the logged in user. If this is horrible for some reason then let me know. So I'm leaning towards B.

6. **Extension permissions.** Least privilege costs some convenience. My recommendation: declare host permission only for the loopback service (`http://127.0.0.1:7665/*`), and request site access on demand via `optional_host_permissions` when you first want observation on a site. The simpler alternative is `<all_urls>` site access, which is easier to build and test but grants the extension broad access and looks alarming in the install prompt. Which posture do you want for this iteration?
   **Answer:** It's useless to look at the loot back service and at the rook port. We are trying to find artifacts attached to any URL, so all_urls seems the way to go

7. **What the extension sends on activation.** My recommendation: the environment ID plus a `llms_txt` capability carrying the file text, and metadata limited to non-sensitive discovery facts such as the page title, the normalized URL, and `observer: chrome`. No reminders in the baseline, since reminder text is instruction-shaped content aimed at agents and deserves its own decision. Is that right, and is there other metadata you specifically want captured?
   **Answer:** Sure, no reminder content, let's focus on the text of llms.txt and the metadata. We should probably talk more about metadata. Because I want to know what we might have access to that might be useful. For now I want to tend towards pulling as much data as we reasonably can, so long as it's not too long form. Obviously, for example, we don't need the full content of the website.

8. **Service address and extension stack.** I recommend the extension default to `http://127.0.0.1:7665/rook` with an options field to override the port, matching `ROOK_PORT`. For code, I recommend plain Manifest V3 TypeScript compiled with the repo's existing build conventions rather than introducing a bundler or framework, and keeping the extension dependency-free. Sound good, or would you rather the port be fixed with no configuration?
   **Answer:** I think this makes sense

9. **Logging and privacy for the extension.** There is no log file in a Chrome extension, so my recommendation is structured one-line diagnostics in the service worker console, an optional small in-memory or `chrome.storage` ring buffer you can inspect while debugging, and request correlation with the service via returned request IDs. Never log page text, capability or reminder contents, or metadata; strip query strings and fragments before logging any URL, since those can carry tokens. Is that sufficient, and do you want a visible in-extension way to view recent diagnostics, or is the console enough?
   **Answer:** I think that's sufficient for now.

10. **How we verify it without fooling ourselves.** I recommend a local fixture site served by a small script that publishes a known `llms.txt`, automated Playwright tests that launch Chromium with the unpacked extension and assert that visiting the fixture activates the environment and that the service then lists and materializes it, plus a manual walkthrough on a real public site with an `llms.txt`. Playwright can load MV3 extensions with a persistent browser context; I will confirm the exact mechanics before dispatch and mark the task blocked if extension automation proves unreliable rather than substituting tests for product QA. Separately, [demo-1](../../KANBAN/youtube-demo.md) still needs a chosen real website plus a concrete question its `llms.txt` answers; do you already have a site in mind, or should I propose candidates?
    **Answer:** Sure, I guess it sounds good, as long as the site fixture is self-contained and does not appear in our production code endpoints anywhere. We can use this same fixture in the future for other forms of artifacts.

## Round 2 — Follow-ups on open answers

Recorded decisions: dwell-time activation (defaults: activate 0s, deactivate 10s, both configurable); trailing slash normalized away; baseline `llms.txt` only; `<all_urls>` posture; self-contained fixture reusable for future artifact types.

1. **Fetch with user session (leans B).** Honest trade-off: (b) means the extension fetches artifact URLs with the user's cookies, so it can read gated content — but that content is then persisted to SQLite and materialized to disk, and logged-in pages may vary per user. (a) sees only public content and is predictable. Middle path: try (a) first, fall back to (b) only for same-URL fetches when (a) 401s/403s, and record in metadata which path succeeded. Acceptable, or strict (b) everywhere?
   **Answer:**Nope. I want to do B everywhere. this is logging to a SQLite directory that is never going to leave the local machine and the user needs access to this information. In the future, we could talk about maybe storing it encrypted or something.

2. **Metadata fields.** Short-form only, nothing page-length. Proposal: `{observer:'chrome', url (normalized), title, favicon_url?, fetched_from (origin root vs page directory), fetch_mode ('public'|'authenticated'), discovered_at}`. Anything to add or cut? Tab ID, window ID, and visit counts stay out.
   **Answer:** The metadata is associated with the environment, not the observer, so you don't need the observer field. If a different observer sees it, it would hopefully be the same metadata. Same deal with fetch mode. Well, actually, we don't even need it. Fetch mode is always going to be just directly fetching it, authenticated. We don't even need to mention it. Never include transit things like the tab ID, because that'll move around.

3. **Nested activation (your Q3 direction).** Confirming the contract before I write todos: the observer activates the full normalized page URL as an environment (even with no artifacts), and separately activates ancestor levels (origin, intermediate path prefixes) **only if** an artifact was discovered at that level. The environment/artifact services then decide composition (querying saved artifacts for each prefix level). Observer never invents artifact-less ancestors. Correct?
   **Answer:** This is ba basically correct. I want to make sure that we don't make any changes to the environment service or artifact service. that will be a for a future work. but for this one Yes, the f full normalized page URL is an environment even if there is no artifacts and if any shorter version of the hierarchy has artifacts attached, then that gets registered activated as well. This probably has implications on how we build the code because there is going to be a process in the observer that travels the hierarchy and looks for different artifacts. And we know that even though we've got one artifact right now, we will be adding other far artifacts types later. So just consider consider the modularity aspects. Don't go overboard in making premature decisions, but keep it in mind.

4. **Display names (carried, not blocking).** All environment IDs need human-readable display names; source undecided. Candidates: observer-supplied `display_name` on activate (e.g. page title for web, app name for Mac), server fallback to environment ID. Accept observer-supplied-with-fallback as the working assumption, details deferred to environment-service-future? Recorded in [environment-service-future](../../KANBAN/environment-service-future.md).
   **Answer:** Sure.

## Round 3 — Fetch mechanics, discovery convention, and lifecycle

Recorded decisions: authenticated fetch (B) everywhere, persisted locally only; metadata belongs to the environment, not the observer (drop `observer` and `fetch_mode` fields, no tab/window IDs); full URL always activates, ancestors activate only when they carry an artifact, no environment/artifact-service changes this iteration; keep code modular for future artifact types without over-engineering now.

1. **How "fetch authenticated" is implemented.** Recommend the background service worker calls `fetch(url, {credentials: 'include'})` directly — the `<all_urls>` host permission already lets it send the real cookie jar for any origin, so no content-script injection is needed. Agreed, or did you picture something else (e.g. fetching from inside the page itself)?
   **Answer:** Actually let's make this a setting that users can turn off. By default I want it to use credentials include but in the settings file wherever we stick that, make it where you can also turn the credentials off. I guess make the settings YAML, so we can also comment into the settings and explain what they all mean. As far as your direct question here, I don't exactly understand the implications.

2. **Per-level discovery convention.** For a visited URL like `https://example.org/project-x/doc-y`, what exactly gets probed at each ancestor level? Recommend treating each level as its own root and requesting `<level>/llms.txt` — i.e. `https://example.org/llms.txt`, `https://example.org/project-x/llms.txt`, `https://example.org/project-x/doc-y/llms.txt`. Matches your Q3 description; confirming before I write the traversal logic. Any depth limit, or walk every path segment regardless of length?
   **Answer:** For now it's gonna be "each level as its own root and requesting `<level>/llms.txt`" As you said, but remember that there is going to be other things that happen at each level. So the lms.text artifact identifier is going to be different from the well-known agent's artifact identifier, and they're both going to have to traverse the hierarchy. But don't worry about that other. I identify our thing yet. just remember that there is going to be more than one, so I want to design it with that notion in mind.

3. **Activation calls for nested levels.** No batch endpoint exists; the observer makes one `POST /rook/environments/activate` per environment ID that needs to go active (full URL always, each ancestor only if its own `llms.txt` was found). Confirms no environment/artifact-service change is needed this iteration. Agreed?
   **Answer:** No changes needed in the environment service or the artefact service. It is as you said it was.

4. **Multi-tab lifecycle across levels.** Since ancestors can now be shared by sibling pages (e.g. two tabs under the same `project-x`), the observer needs reference counting per environment ID, not just per full page URL: an ancestor only deactivates once no tab (past the dwell-out window) still implies it. Is that the behavior you want, or something simpler for this iteration?
   **Answer:**Yes, that is true, good call.

5. **Metadata, finalized.** Given the per-level convention, is `fetched_from` still meaningful (it was origin-root vs. page-directory, but now every level is probed the same way)? Proposed final shape: `{url, title, favicon_url?, discovered_at}`. Cut `fetched_from` too, or keep it for something else?
   **Answer:** I think the final shape, based on what you're saying, should be, {url, title, favicon_url?} The time we discovered it can be tracked server-side later.

6. **Fixture site shape.** To actually test nested activation, the fixture needs `llms.txt` at more than one level (e.g. root and one nested path) so Playwright can assert that only levels with artifacts activate. Reasonable, or should the fixture start single-level and nesting gets a dedicated follow-up test?
   **Answer:** Sure, that makes sense.

### Round 3 Q1 resolution (settled in chat)

The user asked for the implications of authenticated fetching; discussed in chat and resolved:

- **Fetch location: background service worker**, using `fetch(url, {credentials: 'include'})`. The `<all_urls>` host permission supplies the real cookie jar and extension requests are not bound by page CORS. No content-script injection: page-context fetching would be subject to CORS and page CSP, and exposes the probe to the page itself.
- **Credentials default `include`, toggleable off** (`omit` = public-only discovery, anonymous probes). Accepted implications of `include`: probes are attributed to the logged-in user in site logs/analytics and count against their rate limits; a deep URL issues one probe per level, most 404 on sites without `llms.txt`; retrieved content may be personalized, so stored content is the user's view rather than a canonical public one. Acceptable while storage stays local-only; revisit if the database is ever synced or shared.
- **Settings live in a standard Chrome options page** backed by `chrome.storage`, not a YAML file. An extension cannot read `ROOK_HOME/config/settings.yml`, and the alternatives (service-hosted config, YAML shipped inside the unpacked extension) were rejected: the first needs a service change this iteration excludes, the second is unpacked-only. Dwell times, credentials toggle, and service port all live here.
- **Dependencies are allowed** where they keep the extension simple; the earlier "dependency-free" preference is not a hard rule. Avoid needless complexity, not libraries.

## Round 4 — Runtime constraints, failure behavior, and privacy boundary

1. **MV3 service worker lifetime vs. dwell timers.** Chrome terminates an idle MV3 service worker after roughly 30 seconds, so a plain `setTimeout` for the 10-second deactivation dwell is not guaranteed to survive, and `chrome.alarms` has a ~30-second floor — coarser than the default dwell. Options: (a) keep dwell state in `chrome.storage.session` and reconcile lazily on the next wake-up event, accepting that a deactivation may land late when nothing else is happening; (b) hold the worker alive while any dwell timer is pending, which fights the platform and burns resources; (c) raise the default deactivation dwell to 30+ seconds so alarms work naturally. I lean (a): correct eventually, honest about timing, no platform fighting. Which do you want, and is a late-but-correct deactivation acceptable?
   **Answer:** We definitely don't want anything as coarse as thirty seconds.I don't know what an MV-3 service worker is, so I guess I have to lean on your recommendation.

2. **When the Rook service is unavailable.** The extension will frequently run while the service is down. Recommend: attempt the call, log a one-line diagnostic on failure, drop the observation, and recover naturally on the next navigation or focus event — no retry queue, no backlog replay, since stale activations are worse than missing ones. Alternative is a small retry/queue for transient failures. Which, and should the options page surface a visible "service unreachable" indicator?
   **Answer:** Yeah, I like your recommendation, we don't need retries.

3. **Re-probe and caching policy.** Without caching, every visit to every level re-fetches `llms.txt` — noisy for the site and slow for you. Recommend an in-memory/`chrome.storage.session` cache keyed by probe URL, holding both hits and misses for a configurable TTL (default ~1 hour), so revisiting a site during a session does not re-probe. Also recommend a size cap on retrieved content (the service rejects JSON bodies over 1 MiB, so cap around 256 KiB and skip oversized files with a diagnostic) and a short per-probe timeout (~5 seconds). Agreed on all three defaults?
   **Answer:** Yep, sounds good.

4. **Where the observer must not look.** With `<all_urls>` and authenticated probes, the extension would otherwise probe your bank, your email, and internal sites. Recommend hard-skipping non-`http(s)` schemes, the Rook service's own loopback origin, and incognito windows, plus a user-editable denylist in the options page (empty by default). Open question: should there instead be an allowlist (nothing observed until you opt a site in)? That is far more private but makes the demo and daily use tedious. Denylist with sensible hard skips, or allowlist?
   **Answer:** Everything sounds good And I want to go with the user editable deny list

5. **Shape of multi-artifact traversal.** You asked that the design anticipate more artifact types without over-building now. Concretely: one traversal that walks the URL hierarchy once, and a small list of "probes", each knowing its own relative path and how to turn a response into a capability — today just `{ path: 'llms.txt', toCapability: text => ({type:'llms_txt', text}) }`. Adding well-known agent files later means appending one entry, not touching the traversal. Is that the right level of abstraction, or still too much for iteration 1?
   **Answer:** Seems good

### Round 4 Q1 resolution (settled in chat)

The user asked what an MV3 service worker is; explained in chat. Platform constraint: Chrome starts the extension's background service worker on an event and terminates it after roughly 30 seconds idle. In-memory state does not survive, and no timer longer than that window is reliable. `chrome.alarms` survives termination but cannot fire more often than ~30 seconds.

Resolved:

- **Keep the 10-second default deactivation dwell.** Leaving a tab is itself an event that wakes the worker, so a 10-second `setTimeout` fires normally while the user is browsing. Reference counts and pending-deactivation deadlines persist in `chrome.storage.session`; every wake-up reconciles expired deadlines first.
- **No `chrome.alarms` backstop.** The only case it would cover is Chrome going completely silent mid-dwell, which the user accepted as negligible.
- **Cap configurable dwell times at 30 seconds.** Beyond the idle window a timer cannot be delivered reliably, so the options page must not offer what the platform cannot honor. The options page validates the input, refuses values above 30 seconds with a short inline explanation of the limit, and stored values are clamped on read with a one-line diagnostic.
- **Chrome quitting or crashing is an accepted limitation.** No extension code runs, so no deactivation is sent and affected environments stay active until the service restarts. The service-side fix is the inactivity timeout already deferred in [environment-service-future](../../KANBAN/environment-service-future.md); it is out of scope here.
- **Probes run in parallel.** `fetch` is asynchronous despite JavaScript being single-threaded, so a deep URL costs about one probe timeout (~5s) in total rather than one per level. Slow sites simply fail to activate.

## Brainstorming complete

All rounds resolved; the user authorized moving to execution planning. Decisions are recorded above and in [todos.md](todos.md).

## Round 5 — user show-me findings (2026-10-08, post-implementation)

User drove the running product (extension loaded unpacked from the worktree, isolated service on port 17665) and reported ten observations. Orchestrator investigated each against the worktree code (`observers/chrome/src/`) and main-checkout service/client code. Disposition below; items marked AGREED are queued for the worker as fix-ups before the section 12 pattern review.

### 1. AGREED — skip non-renderable surfaces (404s, non-pages)

Today `worker.ts` `refresh()` probes every focused URL that passes `observable()`, including 404 pages, `data:`/PDF/downloads, and error surfaces — and still activates the full normalized URL even with zero artifact hits (`desired()` always keeps the last hierarchy level). Nothing checks `tab.status`, HTTP status, or content type. Fix direction: in `refresh()`, skip observation when the tab reports a failed load or a non-HTML document (e.g. check `chrome.tabs` status / `contentType` signals available to the worker, treat probe-level HTTP errors as absence rather than evidence), and do not activate a URL whose own load failed. Needs a worker decision on exactly which tab signals are reliable from an MV3 service worker; the fixture should gain a 404 page and a non-HTML asset to pin the behavior.

### 2. AGREED — use the Rook logo; no "capital R" anywhere in this repo

The client already uses the real logo (`client/src/App.tsx` imports `assets/rook/rook-logo-purple.svg`; no capital-R placeholder exists in client code). What the user saw is presumably the extension's toolbar button: `observers/chrome/manifest.json` declares no `action` icon and no `icons` block, so Chrome renders a default glyph. Fix: add extension icons derived from `client/src/assets/rook/` (likely `rook-head.svg` at 16/32/48/128) and wire `action.default_icon` + top-level `icons` in the manifest. Confirm with the user whether the gradient or flat head is preferred.

### 3. EXPLAINED — probe cache and probe timeout

Both were agreed in Round 3 Q3. **Probe timeout** (default 5s): each `llms.txt` fetch races an `AbortSignal.timeout`; probes for all hierarchy levels run in parallel, so a deep URL costs roughly one timeout total, and a slow level simply misses. **Probe cache** (default TTL 1h): probe results — hits *and* misses — are cached in `chrome.storage.session` keyed by probe URL (`<level>/llms.txt`), so revisiting a site within the hour does not re-fetch. Changing the credentials toggle clears the cache (auth can change what a URL returns). User asked for the explanation only; no change unless they want different defaults.

UPDATE the user doesn't need to see a  
probe time timeout as an option. so just keep that in the code. It's   
not even a setting. And pro cache is not the right word. Just say      
capability cache and definitely set it to a day because it's where     
all the capabilities are going to be stored somewhere. 

### 4. AGREED — remove the extension-side size cap

Today `sizeCap` (default 256 KiB, max 262144) guards the service's 1 MiB JSON body limit: `discovery.ts` checks `content-length` and streams with an abort above the cap, logging `oversize`. Per the user, drop the cap entirely: fetch the whole body, POST it, and if the service rejects it, log the failure (`http_4xx` already flows through `send()`'s logging + `x-request-id` correlation) as the diagnostic. Remove the size-cap field from the options page and `Settings`; keep `boundCache`'s 4 MiB session-storage hygiene bound as-is (that one protects Chrome quota, not the service). Watch for pathological multi-MB `llms.txt` files bloating session storage via the cache — flag if observed.

### 5. EXPLAINED — "This can read and change site data" is Chrome's, not ours

That submenu comes from the `<all_urls>` host permission in the manifest: it lets the user restrict which sites the extension may run/probe on, per site. It is unrelated to our denylist — the two are independent layers (Chrome's per-site grant vs. our in-extension `observable()` denylist check). Our README already documents why `<all_urls>` is required (artifact discovery must probe arbitrary sites' `llms.txt`). Possible follow-up, not yet agreed: surface the relationship in the options page (e.g. a note that Chrome-level allowances and the Rook denylist both apply).

### 6. EXPLAINED — the options page, field by field

Screenshot shows the standard options form (`options.html`). Fields: **Activation dwell** (delay before a newly focused URL activates; default 0s) and **Deactivation dwell** (how long after losing focus a URL stays active; default 10s) — both capped at 30s by the MV3 lifetime constraint (Round 4 resolution), values above rejected inline. **Include site credentials** (whether `llms.txt` probes send cookies/auth; toggling clears the probe cache). **Rook service port** (which loopback port the extension POSTs activate/deactivate to; default 7665, demo uses 17665; also drives the loopback hard-skip in `observable()`). **Probe cache TTL** and **Probe timeout** (see item 3). **Maximum artifact size** (see item 4 — slated for removal). **Denylist** (one hostname or URL prefix per line, applied on top of the hard skips for non-http(s), the service's own loopback origin, and incognito). The red "Could not establish connection. Receiving end does not exist." banner is a page-side artifact of opening `options.html` directly / the worker not yet having the options listener — harmless, and worth a worker look only if it persists from the real Options entry point.

UPDATE: just add short descriptions to all the options that remain. 

### 7. INVESTIGATED — environments not staying active; likely the 10s deactivation dwell working as designed, but two suspects need worker confirmation

Service side is innocent: `service/services/environment/index.ts` keeps an in-memory `active` set with no expiry — presence lasts until an explicit deactivate (or restart). So flapping comes from the extension. Prime suspect: normal behavior — the default deactivation dwell is 10s, so switching tabs/windows or losing focus deactivates 10s later by design. If the user saw faster churn, suspects are: (a) `refresh()` treats every `onUpdated`/focus event as `changed`, moving the previous tab's ids to a `leaving:*` key — rapid `changed` flapping during page load could reset presence; (b) `reconcile()` deactivates anything in `reported` but not in `wanted`, and `wanted` derives from session-storage presence that may have been dropped by MV3 worker termination. Worker to reproduce with the worker console open (`rook.chrome` JSON lines) and confirm whether observed churn matches the 10s dwell or is a presence-tracking bug.

UPDATE We don't need a deactivation dwell as presented here. The idea was that we activate any website as soon as we see it, but deactivate it if people aren't actually really, really looking at it. For example, if I've got 400 tabs open in Chrome and I'm just like clicking randomly on the tabs. I'm gonna spend like a second there, and then if I don't spend any longer than that then I'm not really looking at the page. So the idea was not to deactivate 10 seconds after leaving the page. Rather, the idea was to deactivate if the page was looking at for only 10 seconds, if the page was looked at for 20 seconds and then I go to some other page, then I don't want to close the first page at 30 seconds, but I want to keep it around, so don't deactivate it. Make sure this makes sense. Tell me otherwise. Also, we probably need a different name than deactivate page, something that is indicative of how long we've dwelled on the page. Well requirement, I don't know. It's I don't know a good name yet.

### 8. LIKELY BUG — `web:https://stripe.com` stuck active; worker to diagnose

`stripe.com` was in the worker's own product QA (real-site activation check), so one plausible story is the worker's own visit left it active and nothing since deactivated it. But stickiness past new navigation deserves suspicion: `reconcile()` only deactivates ids in `state.reported`, and `reported`/`observations` live in `chrome.storage.session` — if the worker was reloaded, the extension updated, or session storage was cleared/evicted, the in-memory link between presence and reported ids breaks and the service-side `active` entry (which never expires, per item 7) orphans permanently. This is the same class as the accepted Chrome-quit limitation, but narrower: any session-storage loss orphans presence. Worker to check the isolated service log for the last activate/deactivate of that id and the extension's stored `reported` list, then propose a reconciliation fix (e.g. on startup, fetch the active list and deactivate ids the extension no longer holds — needs a worker proposal since activation/deactivation API shape is service-owned and currently out of scope).

### 9. AGREED (pending worker feasibility check) — environment ids should drop the scheme: `web:stripe.com/x/y/z`

Today `worker.ts` builds ids as `'web:' + level` where `level` is a full origin/URL (`https://stripe.com/x`), yielding `web:https://stripe.com/x/y/z`. The user wants `web:stripe.com/x/y/z`. This changes environment identity, so it touches the service's `environmentId()` validation (`service/services/environment/validation.ts`), stored ids/SQLite contents, the client routes, the seed data, and all extension tests — it is NOT extension-only despite looking that way. Queued as a proposed change for the worker to size: confirm validation regex accepts scheme-less `web:` ids, migrate/rename implications for existing rows, and test updates across extension + service + client. If sized small, fold into this task; if it ripples, split to a follow-up task.

### 10. AGREED — don't capture redirect/HTML responses as `llms.txt`

Today any HTTP 200 body becomes an `llms_txt` capability regardless of content type: Google's `https://docs.google.com/llms.txt` returns an HTML redirect page, which was stored verbatim as the capability text. Fix direction: only accept responses with a text-ish `Content-Type` (`text/plain`, `text/markdown`, maybe `text/*`), treat HTML (and non-2xx, already misses) as absence, and optionally follow same-origin redirects explicitly rather than relying on `fetch`'s default redirect-following (which turned a cross-host redirect into a captured body). `fetch` follows redirects by default, so the worker must decide: check `response.url`/content-type post-redirect, restrict to `redirect: 'manual'` or same-origin, and define what counts as a valid artifact MIME. Add fixture cases: an HTML-at-`llms.txt` page and a redirecting one.

UPDATE I think if there is a text document at that location, then we use it. If there's a 404 or a redirect, then, or if it's not a text document, then we don't read it as an llms.txt

### Queued worker fix-ups (CONFIRMED with user updates — dispatched 2026-10-08)

1. Skip failed/non-HTML loads (item 1) + fixture 404/non-HTML cases.
2. Extension icons from Rook logo assets (item 2); worker's choice, flat `rook-head.svg` recommended (reads at 16px); user vetoes at next show-me if wrong.
3. Settings rework (items 3+4+6): probe timeout becomes a code constant (NOT a user setting); rename probe cache to **capability cache**, default TTL 1 day; remove `sizeCap` from `Settings` and the options page entirely (fetch whole body, rely on service rejection + `http_4xx` logging); add a one-line description under every remaining options field.
4. Probe acceptance (item 10, per user update): use the body as `llms.txt` ONLY when the response is a text document at that location (text-ish `Content-Type`); 404, redirect, or non-text means no capability. Worker decides redirect handling (`redirect: 'manual'` vs. post-redirect content-type check) + fixture HTML/redirect cases.
5. Dwell semantics rework (item 7, per user update — replaces deactivation-dwell): activate immediately on focus (activation dwell stays, default 0s); on leaving a page, compare focused duration against the attention threshold (default 10s, configurable, still capped at 30s by MV3): focused SHORTER than threshold = drive-by, deactivate; focused LONGER = keep active indefinitely (no deactivation on leave). Rename `deactivationDwell` to something attention-indicative (worker proposes, e.g. `attentionThreshold`/`minDwell`). OPEN QUESTION for worker to answer with evidence: long-viewed pages then never deactivate within a session, so the active set grows all day until Chrome quit/service restart — acceptable, or do we need a cap (e.g. keep N most recent)? Report reasoning, do not unilaterally add a cap.
6. Diagnose stripe stickiness (item 8) with console/log evidence; propose reconciliation fix (startup reconciliation against the service's active list is service-API-touching and out of scope — proposal only).
7. Size the `web:` scheme-less identity change (item 9); fold in or split out.
8. Docs: extension README (`<all_urls>` vs. denylist note, item 5); revisit options-page connection-error banner if reproducible (item 6).


## Round 6 — second show-me, held directly in the worker's session (2026-10-08)

Recorded from the worker's session transcript after the fact. This round happened as a direct user↔worker conversation rather than through the orchestrator, so nothing was captured here while it ran; the content below is recovered verbatim in substance from that exchange so it is not lost with the session.

### Worker's concerns presented at the gate

- **Presence accumulates.** A page viewed past the threshold stays active after the user leaves. No cap added: evicting an older page would contradict the requested behavior.
- **Stripe already stuck active.** Service reports it; the reopened extension profile has no Stripe entry in saved presence. Consistent with session-state loss orphaning service presence. Safe fix needs observer-scoped service reconciliation, proposed only.
- **An already-open tab needs a reload after extension reload.** The worker needs a new main-frame response to verify HTTP status and HTML MIME type; tab completion alone establishes neither.
- **Scheme-less IDs deferred.** ID remains `web:https://stripe.com`; changing it needs stored-data migration and an HTTP/HTTPS collision decision.
- **16px icon needs visual approval.** Worker chose the flat Rook head.

### User's answers and new instructions

1. **Eviction is not the observer's job.** The service can carry that logic; it is a separate detail, out of scope for this implementation. The rule stands: dwell for the required time → not deactivated; leave before it → deactivated.
2. **Attention threshold default becomes 5 seconds**, not 10.
3. **Fix the stuck Stripe presence by whatever reasonable means**, including modifying the server code if needed. If it turns out to be a big job, report back and it becomes a separate task.
4. **No special handling for extension reloads.** Assume the extension is loaded once. Reloading is rare enough to be negligible, and is not worth added code complexity.
5. **Implement scheme-less `web:` IDs.** The database may be blown away for this, including the so-called production database — none of the data is meaningful; this is all pre-public code. This reverses the Round 5 deferral, which was grounded entirely in migration cost.
6. **Icon is acceptable.** Open question from the user, not a directive: is there a good way to make the area around the circle transparent?
7. **Fixture is broken and must be fixed and restarted.** `/project/no-file/file.pdf`, `/html/doc`, and `/redirect/doc` all appear to 404, so those checks tested nothing. Replace the PDF example with an HTML file or similar. User suspects the fixture app was never restarted.
8. **Options screen takes the client app's styling by repeating its CSS.** Explicitly no shared stylesheet or other clever cross-cutting mechanism yet.
9. **Remove the denylist** from the options screen and from the code. This reverses the Round 4 decision that chose a user-editable denylist over an allowlist; `<all_urls>` remains in the manifest, so no in-extension site exclusion remains.
10. **Remove the "Include site credentials in capability discovery" setting.** Probe credential behavior is no longer user-configurable.
11. **Return with an updated walkthrough.**

### Status when the session ended

The worker began implementing immediately and did not commit: `HEAD` remained at `ae6b144` with the icons, `options.html`, `core.ts`, `discovery.ts`, `options.ts`, `worker.ts`, and all four test files modified in the working tree. Last file written was `observers/chrome/options.html` — options page restyled to match the client, with the credentials and denylist fields removed.

## Round 7 — takeover assessment concerns (2026-10-08; awaiting user decisions)

1. **Stuck-presence fix is unsafe.** Startup reconciliation deactivates *every* active `web:` ID missing from this extension's session state: it may erase another observer's presence and, after session-state loss, pages intentionally retained after a long view. The E2E test only proves it removes a synthetic stale Stripe ID. Without durable ownership, stale and retained presence cannot reliably be distinguished. **Choose:** observer-scoped service ownership/leases (recommended; medium-to-large, eligible for the separate task authorized in Round 6), or leave orphans until service restart (small, but Stripe remains unfixed). Do not ship blanket deactivation. A: Go ahead and deactivate even though you think it's unsafe. I'll deal with the repercussions later when it becomes obvious that it's a important thing.

2. **Scheme-less IDs collide.** HTTP and HTTPS versions of a host/path become one ID, potentially combining different capabilities, metadata, or trust contexts. This is uncommon but real; discarding the database does not resolve it. **Choose:** intentionally merge and define which observation wins (smallest), encode scheme in the ID (small, but differs from the requested form), or define HTTP→HTTPS canonicalization (more work and site assumptions). A: I don't care remove the schemaless ids.

3. **Privacy reversal.** With the denylist and credentials toggle removed, `<all_urls>` permits authenticated probes on sensitive/internal sites. Chrome's site-access controls remain, but no in-extension exclusion does. **Confirm** this is intentional; the README must stop recommending removed controls. A:I don't care. Remove the deny list. Here's what you do. Just make it so that if Chrome's site access controls have it so that permission is denied, just make that not error out. If for some reason this will always out then help me understand why, but I figure like we can do like a fallback, like, try to do the signed-in version, and if that errors, then do the fallback version.

4. **Still incomplete.** Product-QA script, service seed, and client tests retain scheme-ful IDs; README retains old settings and PDF path. Restart/check all fixture URLs; inspect icon transparency. Extension/service tests (12 each) and extension/service/client typechecks/builds pass. Client tests require isolated `scripts/qa.sh`; live QA is outstanding. No Round 6 commit exists. Finish it
