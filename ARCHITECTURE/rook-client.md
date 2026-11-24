# Rook client

Read-only browser inspection in [`client/`](../client/), not chat. Vite, React, TypeScript, React Router, Tailwind; plain typed fetch. Fastify serves the build at `/rook/client/`, including nested direct links. APIs remain JSON outside that client route; no browser service configuration (WebMCP page transport has separate token-protected CORS routes). The same build is hosted unchanged inside the Chrome observer's native side panel; narrow-width (~360px) media rules in [`client/src/style.css`](../client/src/style.css) adapt the layout without forking routes, API calls, polling, or diagnostics.

## Views and data

- List: `GET /rook/environments` with no parameters, so the service's default activity window and no artifact filter apply; rows render in the server's order, most recently activated first. Environment ID, one count chip per capability type (`agent skill`, `llms.txt`, `webmcp`, `agents.md`, `applescript`) or “No capabilities”, links. Poll every five seconds, no overlapping requests; cancel on leaving. Stable ID keys and equal-payload suppression retain rows/focus. Keep last successful data during failures with a connection banner until recovery. Empty success says “No recently active environments”.
- Environment: `/rook/client/environments/:id` uses `GET /rook/environments/detail?environment_id=...`; compact Capabilities/Reminders tables (type, name, provenance columns; whole row clickable), no artifact contents or materialized paths on the page, plus a footer link to the metadata page.
- Skill: `/rook/client/environments/:id/skills/:skillName` uses the stored artifact name from the detail payload (the same name the materialized directory is named after); skill header plus the files as one connected accordion group in `.files`, expanded contents as scrollable plain text, artifact path shown truncated with a Copy path control.
- AppleScript: `/rook/client/environments/:id/applescript` shows the generated skill's on-disk path with Copy path, then one accordion per `.sdef` source titled by its bundle-relative path whose body is the raw XML as scrollable plain text (never parsed or reformatted). A source the service omitted shows “Dictionary file unavailable” with its path. Generated skill text is not shown. The browser never reads local paths itself.
- Text artifacts: `/rook/client/environments/:id/llms.txt`, `/rook/client/environments/:id/agents.md` (exactly as published, never HTML), `/rook/client/environments/:id/reminders/:reminderName`, and `/rook/client/environments/:id/metadata` render plain readable text (metadata as formatted JSON) under the breadcrumb plus the artifact path with Copy path. Reminder names are single URL segments.
- Route encoding: environment IDs are single `encodeURIComponent` segments with no prefix; decode the original URL segment exactly once (Router params otherwise conflate literal `%2F` with `/`). Skill identity is the stored artifact name, not the snapshot position.
- Copy path uses the Clipboard API and falls back to a user-gesture copy where that is blocked, as in the cross-origin iframe of the Chrome side panel (which also grants `clipboard-write`).
- Environment landing and WebMCP detail poll every five seconds, without overlapping requests; disappeared live tools show an explicit empty state, distinct from an outage. Unchanged payloads preserve UI state. Static artifact, reminder and metadata details load on navigation only. Missing content/request failures show an error banner and back navigation.
- All supplied content is text, never executable markup. Inspection does not confer permission. No browser SQLite/filesystem access or separate source of truth.

## Interaction and diagnostics

Light, restrained styling; semantic links/headings/landmarks and native disclosure controls usable by keyboard and Playwright. Plain-text paths/content wrap on narrow screens.

Browser Console records startup, API failure/recovery, and rendering failures with operation/status/request ID when available. Repeated list failures are suppressed until recovery; no payload, environment URL, or raw exception logging; no log upload. Correlate with Fastify logs as described in [logging](logging.md). [Scripts](../scripts/README.md) provide isolated startup, seeds and live Chromium QA.

## Future behavior

Ordering, recently active environments, search, richer inspection, authoring, and capability approval/rejection workflows. A dedicated per-capability API may replace full-environment reads. Authorization remains separate from content delivery; automated review cannot replace user consent.

WebMCP capabilities use a `/webmcp` detail view with the generated skill header/path and a single-file SKILL.md accordion of tool-named sections carrying each tool's complete inline definition. This is inspection, not a browser tool-invocation UI.
