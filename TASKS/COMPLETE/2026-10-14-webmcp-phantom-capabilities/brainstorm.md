# Brainstorm: phantom WebMCP capabilities

Official task: TASKS/KANBAN/webmcp-phantom-capabilities.md Execution: [todos.md](./todos.md) Status: ready; operator explicitly waived Q&A and asked for a simple todo list.

## Report (operator)

Several environments in the Chrome Observer side panel show `webmcp · 1`, yet their WebMCP views list no tools. See [observer-screenshot.png](./observer-screenshot.png). The suspicious ones are deeper pages (a LinkedIn post, a Luma event page, a Google Form); shallower pages on the same sites (LinkedIn notifications, Luma home) correctly show no capabilities. Cloudflare really has WebMCP and is correct. The operator suspects one underlying cause for all of them and wants the reason identified.

## Starting leads (unverified; do not treat as conclusions)

- Stale data: an earlier build registered a WebMCP bundle for these origins before the discovery gate (`6922779`, `a352102`). If clearing only happens through a live connection's empty snapshot, the gate would now prevent the very connection that would clear the old capability, leaving it attached forever.
- The environment ID or capability may be keyed per origin/path in a way that lets a later empty or failed observation leave the earlier non-empty bundle in place.
- The "1" may count a bundle record (or a generated skill) rather than tools, so an empty bundle still renders a chip. Check what the chip counts versus what the WebMCP detail lists.
- Some deeper pages (Google Forms, LinkedIn posts, Luma events) may load tools from a framework/polyfill or an iframe that the probe or the registration path treats differently.
- The side panel (client) and the service may disagree: check the service `/rook/environments` and `/rook/environments/detail` responses, not just the UI.

## Where to look

- Chrome observer: `observers/chrome/src/webmcp-owner.ts`, `webmcp-page.ts`, `discovery.ts`, `worker.ts`, `panel.ts`.
- Service: WebMCP registration/bundle handling under `service/api/webmcp/` and `service/services/` (capability materialization, empty-snapshot clearing, retention of saved capabilities).
- Client: how the chip/count and the WebMCP detail view derive their data (`client/src/`).
- Docs: `ARCHITECTURE/external-observers.md` (native WebMCP owner lifecycle), `PRODUCT/environments.md`.
- Context: `TASKS/COMPLETE/2026-10-14-webmcp-discovery-before-injection/webmcp-discovery-before-injection.md` and its brainstorm.

## Data access rules

The affected environments live in the operator's production Rook (default `~/.rook`, port 7665). Reading them is allowed **read-only** through the HTTP GET APIs (`/rook/environments`, `/rook/environments/detail`) to see which are active/saved and what bundle each holds. Do not POST/activate, seed, delete, modify, or run migrations against production, do not open the production SQLite file for writing, do not run the service against `~/.rook` or port 7665, and do not paste private page content into task documents (environment IDs and tool counts are fine). Reproduce with an isolated `ROOK_HOME` and nonproduction port, and with the isolated headless-Chromium observer helper `plugins/codex/fixture-qa.mjs` pattern if browser behavior is needed; never drive the operator's normal Chrome profile.

## Deliverables

1. `findings.md`: the root cause with evidence (what the service and observer actually hold for each suspicious environment, why each gets the chip, why the others do not, and whether one cause explains all three).
2. A fix plan in the same document.
3. The fix, written test-first, with regression tests; observer, service and client tests/typecheck/build pass.

Decisions that are really product decisions (for example whether existing saved phantom capabilities should be cleared automatically, or how long saved WebMCP capabilities should persist) go to the supervisor via `contact_supervisor` rather than being guessed.
