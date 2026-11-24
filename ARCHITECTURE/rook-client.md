# Rook client

[`client/src/App.tsx`](../client/src/App.tsx): read-only React/TypeScript inspection with React Router, Vite, Tailwind, and typed fetch in [`api.ts`](../client/src/api.ts). Fastify serves the build at `/rook/client/`, including nested direct links. Chrome's side panel embeds the same build; CSS adapts it to narrow widths.

## Views

Routes below are relative to `/rook/client`:

| Route | Content |
| --- | --- |
| `/environments` | default recent-environment list, server recency order, capability-type counts |
| `/environments/:id` | capability/reminder links and metadata link |
| `/environments/:id/skills/:skillName` | frontmatter, text-file accordions, materialized path/copy |
| `/environments/:id/webmcp` | live tool-name accordions with descriptions/input schemas, generated path/copy |
| `/environments/:id/applescript` | generated path/copy and raw `.sdef` XML accordions; unavailable-file placeholders |
| `/environments/:id/llms.txt` or `/agents.md` | plain text and path/copy |
| `/environments/:id/reminders/:reminderName` | reminder text and path/copy |
| `/environments/:id/metadata` | formatted JSON |

All detail views use full-environment detail requests. Environment IDs are encoded single segments, decoded exactly once from the raw route. Skill lookup uses the stored artifact name.

## Refresh and failures

The list, environment landing, and WebMCP view poll every five seconds without overlapping requests; static details load on navigation. Equal payloads preserve state, leaving cancels requests, and failures retain prior data with a banner. Disappeared live tools show “No connected WebMCP tools,” distinct from an outage.

Content renders as text, never executable HTML. Clipboard API has a user-gesture copy fallback; the side-panel iframe grants `clipboard-write`. Provenance is currently shown as “observer supplied” for capabilities; reminders inspect their `personal` flag. There is no tool-execution, authoring, approval, or log-view UI.

Browser diagnostics use `rook.client`; see [logging](logging.md). [`scripts/qa.sh`](../scripts/qa.sh) runs Playwright against an isolated real service.
