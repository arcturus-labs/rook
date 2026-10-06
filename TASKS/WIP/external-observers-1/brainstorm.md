# Brainstorm: External observers — 1 (Chrome)

Official task: [external-observers-1](../../KANBAN/external-observers-1.md)
Planning directory: `TASKS/WIP/external-observers-1/`
Execution plan: [todos.md](todos.md)
Status: planning; no implementation authorized.

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details

User instruction: start with the Chrome observer as the first external observer, using the existing `external-observers-1` and `external-observers-future` cards, and get rolling.

Task card requirements:

- Start with a basic observer under `observers/`. Chrome (and later Mac) call the same activation/deactivation API using environment identity, independent of which observer detected it.
- Chrome reports `web:<URL>` environments and discovers published capabilities (e.g. `llms.txt`, well-known agent files, A2A cards). URL granularity and formats remain open.
- Preserve useful subtype detail rather than identifying only a generic surface.
- Logging: standard platform logging (Chrome extension diagnostics) covering lifecycle, observations sent, API results, and errors. Document where to inspect logs. Never log page content, capabilities/reminders, arbitrary metadata, secrets, or sensitive URLs. Failures must be diagnosable without ad hoc logging.
- Carry deferred work into [external-observers-future](../../KANBAN/external-observers-future.md).

Demo contribution ([demo-1](../../KANBAN/demo-1.md)):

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
   **Answer:**

3. **Environment identity and URL granularity.** `web:<something>` is the identity. Which parts of the URL count? Nested environments are a known future concern (`https://example.org`, `https://example.org/project-x/`, and a deeper path can each carry their own capabilities), so I recommend keeping the full path rather than collapsing to the origin. Concretely: lowercase scheme and host, drop default ports, drop query string and fragment, and treat trailing slashes as meaningful. That makes `https://example.org/project-x/` a different environment from `https://example.org/project-x`. Is that the granularity you want, and is there anything that must be normalized differently?
   **Answer:**

4. **Discovery scope for this iteration.** My recommendation for the baseline: fetch only `/llms.txt` at the environment's own origin, and treat it as the only capability type in scope. Optional follow-ups (not required for the demo): `/.well-known/` agent skill files, A2A agent cards, `AGENTS.md`. Should any of those be pulled into this iteration, and do you want discovery to consider a page's own directory in addition to the origin root?
   **Answer:**

5. **How discovered files are fetched.** Two honest options. (a) The extension's background service worker fetches `/llms.txt` with `credentials: 'omit'`, so it only ever sees publicly published content and never uses your logged-in session. (b) Fetch from inside the page, which uses your cookies and can therefore read gated content, at the cost of acting with your session. I recommend (a) for this iteration because it is predictable and easy to reason about, accepting that sites requiring login will not be discovered. Agreement, or do you want (b) for gated sites?
   **Answer:**

6. **Extension permissions.** Least privilege costs some convenience. My recommendation: declare host permission only for the loopback service (`http://127.0.0.1:7665/*`), and request site access on demand via `optional_host_permissions` when you first want observation on a site. The simpler alternative is `<all_urls>` site access, which is easier to build and test but grants the extension broad access and looks alarming in the install prompt. Which posture do you want for this iteration?
   **Answer:**

7. **What the extension sends on activation.** My recommendation: the environment ID plus a `llms_txt` capability carrying the file text, and metadata limited to non-sensitive discovery facts such as the page title, the normalized URL, and `observer: chrome`. No reminders in the baseline, since reminder text is instruction-shaped content aimed at agents and deserves its own decision. Is that right, and is there other metadata you specifically want captured?
   **Answer:**

8. **Service address and extension stack.** I recommend the extension default to `http://127.0.0.1:7665/rook` with an options field to override the port, matching `ROOK_PORT`. For code, I recommend plain Manifest V3 TypeScript compiled with the repo's existing build conventions rather than introducing a bundler or framework, and keeping the extension dependency-free. Sound good, or would you rather the port be fixed with no configuration?
   **Answer:**

9. **Logging and privacy for the extension.** There is no log file in a Chrome extension, so my recommendation is structured one-line diagnostics in the service worker console, an optional small in-memory or `chrome.storage` ring buffer you can inspect while debugging, and request correlation with the service via returned request IDs. Never log page text, capability or reminder contents, or metadata; strip query strings and fragments before logging any URL, since those can carry tokens. Is that sufficient, and do you want a visible in-extension way to view recent diagnostics, or is the console enough?
   **Answer:**

10. **How we verify it without fooling ourselves.** I recommend a local fixture site served by a small script that publishes a known `llms.txt`, automated Playwright tests that launch Chromium with the unpacked extension and assert that visiting the fixture activates the environment and that the service then lists and materializes it, plus a manual walkthrough on a real public site with an `llms.txt`. Playwright can load MV3 extensions with a persistent browser context; I will confirm the exact mechanics before dispatch and mark the task blocked if extension automation proves unreliable rather than substituting tests for product QA. Separately, [demo-1](../../KANBAN/demo-1.md) still needs a chosen real website plus a concrete question its `llms.txt` answers; do you already have a site in mind, or should I propose candidates?
    **Answer:**
