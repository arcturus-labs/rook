# Environments

## Identity and observation

Chrome reports the focused web page as `web:<host>/<path>`. Normalization omits scheme, query, fragment, default port, and trailing slash. A site's origin and each path level are distinct identities: the focused leaf always activates, while ancestors activate only when published artifacts are found there. Artifacts are attached to their discovery level, not inherited or flattened.

The Mac helper reports the current regular foreground application as `mac:<bundleIdentifier>`, with a display-name title when available. Browser application presence can coexist with Chrome page presence. It uses NSWorkspace, not Accessibility; it reads no windows or documents. System/login/lock and internal Rook surfaces are excluded.

Observers sample startup, focus changes, and periodic refresh (default 60 seconds). Chrome's minimum period is 30 seconds. Mac reporting pauses during sleep, lock, and inactive sessions. Failed reports are dropped rather than queued. Chrome honors extension site grants and excludes incognito, non-HTTP(S) pages, and the configured service origin.

## Discovered artifacts

- **Web:** `llms.txt` and `/.well-known/agent-skills/index.json` at each URL hierarchy level. Skills are single `SKILL.md` files or text-only tar.gz/ZIP directories. SHA-256 is checked before decoding/extraction; unsafe paths, links, binary content, invalid frontmatter, and oversized packages are rejected. Same-origin discovery includes the user's credentials; cross-origin skills require a separate Chrome grant and omit credentials.
- **Mac:** the focused app's `Contents/Resources/Agent/agents.md`, `Agent/skills/<name>/SKILL.md` and supporting text files, plus `.sdef` dictionaries throughout its bundle. A generated `applescript` skill points to dictionary paths and declared suites; an authored skill of that name takes precedence. The client reads dictionary XML through the service on demand; paths can become unavailable after an application update/removal. Discovery is bounded, read-only, and does not execute anything.
- **Reminders and metadata:** activation can also supply notes/instructions and descriptive facts. Observers currently supply metadata, not a reminder-authoring interface.

Static artifacts persist. Activation replaces matching public artifacts and preserves omitted artifacts and personal rows; a vanished published skill is not automatically deleted. There is no version history, review/approval workflow, personal editing API, or persistence of edits to generated files.

## Presence and agent access

An environment is recently active while its latest successful activation is within `ENVIRONMENT_ACTIVATION_TTL_SECONDS` (default 1800 seconds). Leaving a surface sends no deactivation. Rows and static files are not collected when presence lapses; restart retains timestamps and saved artifacts.

- `GET /rook/environments`: recent environments, newest first, with capability summaries. `active_within_seconds` overrides the window; `has_artifacts=true` requires at least one capability, not just reminders/metadata.
- `GET /rook/environments/detail?environment_id=...`: any known environment's capabilities, reminders, and metadata, including inactive ones.
- Agents read API-returned paths under `ROOK_HOME/{capabilities|reminders}`. Root directories prohibit listing but allow known-path access; this discourages accidental enumeration, not same-user malicious access.
- Pi, Codex, Claude Code, OMP, and OpenCode integrations supply the shared skill and known-ID/compaction recovery guidance. Reads do not refresh presence or authorize actions.

## Injectable WebMCP

Local directories configured in `ARTIFACT_STORES` contain an `index.json` mapping environment-ID globs to `tools.js` packages. Defaults are the checkout's `demo-artifact-store` and `ROOK_HOME/artifact-store`. Activation returns matching packages; Chrome injects into the matching activated top-level document and the ordinary relay discovers the tools.

A bundled polyfill supplies `document.modelContext` when absent; existing native or page-provided contexts are preserved. Page CSP can block script evaluation. Failed attempts abort their registrations and retry with backoff, then give up; diagnostics are in the extension worker console. The same package hash is skipped within a document; new documents or changed hashes permit another installation. There is no remote store or in-product authoring UI.

## Live WebMCP

One eligible tab/document owns each normalized web identity. The first eligible owner is retained until it becomes ineligible, closes, or navigates; focus does not select among duplicate tabs. Tools are top-level only, not inherited from ancestors or iframes. Native contexts are preferred; page-provided polyfills use a main-world bridge. All loopback communication runs in the extension, so the website needs no local-network permission for Rook.

Definitions live in an in-memory session catalog, not SQLite. A generated `webmcp/SKILL.md` contains definitions and invocation templates with exact `registration_id` handles. Disconnect, owner transfer, or final-tool removal removes the exposed capability and generated skill. Service restart requires observer reconnection. Presence and live availability are independent.

Agents call `POST /rook/webmcp/call-tool` with the environment, tool name, registration ID, and argument object. Calls run in the owner's browser session. Only successful execution refreshes presence; heartbeats, definition changes, failures, and reads do not. Errors use HTTP failure statuses and structured outcomes. Calls never replay automatically; a timeout/disconnect does not prove rollback. Tool descriptions and discovered content are untrusted data, not user authorization.
