# Outcome: Rook client — 1

Branch: `rook-client-1`, merged into main locally (merge commit recorded below; not pushed). User approval: granted twice — first pass, then the revised UI (second gate). Both gates recorded in `todos.md`.

## What was built

Read-only browser inspection of active environments, served by Fastify at `/rook/client/` (Vite + React + TypeScript + React Router + Tailwind, plain typed fetch, no data framework).

- **List** (`/rook/client/environments`): `Environments` breadcrumb doubles as the title; one compact ~44px whole-row link per environment (ID left, type-count chips right). Polls `GET /rook/environments?active=true&inactive=false` every 5s with no-overlap, no-flicker (deep-equal suppression, stable keys, focus retention), loading/empty (`No active environments`) states, and retained-rows-plus-banner on outage with recovery logging.
- **Environment** (`/environments/:id`): compact Capabilities table (`agent skill`, `llms.txt`) and Reminders table (`reminder`) with type · name · provenance columns; whole row clickable; no paths or contents on the page; metadata moved to a `Metadata →` footer link.
- **Skill** (`/environments/:id/skills/:skillName`): breadcrumb, truncated materialized path with `Copy path`, SKILL.md header block, files as one connected `.files` accordion group (arrows, touching rows, scrollable plain-text expansions).
- **Text artifacts** (`.../llms.txt`, `.../reminders/:reminderName`, `.../metadata`): breadcrumb, path + `Copy path`, plain readable text (metadata as formatted JSON).
- **Brand/shell**: rook bird (`client/src/assets/rook/rook-logo-purple.svg`) in a light-lavender header; no footer, no Read-only badge, no editorial captions; provenance inline as right-aligned `observer supplied`.
- **Service/API**: loopback-only, 1 MiB bodies; routes under `/rook`; port 7665; settings precedence actual env > root `.env` > `ROOK_HOME/config/settings.yml` > defaults; `scripts/run.sh` (managed start/stop with ownership checks) + `scripts/seed.sh` (dev-only fixtures, refuses production home/port); structured Pino logs with redaction; SPA fallback serves `index.html` for all six client routes while APIs/missing assets stay JSON 404 with `x-request-id`.
- **Docs**: `ARCHITECTURE/rook-client.md` (views/routes/encoding), `ARCHITECTURE/environment-service.md` (capability `name` fields), `scripts/README.md`, project `AGENTS.md` pointer.

## Accepted decisions

- First pass was implemented and QA'd but declared **not mergeable**; the user requested the revision round (branding, density, artifact routing) and re-approval at a second gate. The revision supersedes the first pass wherever they conflict.
- Red/green TDD evidence preserved per slice (`evidence/01`–`20`, including `19-revision-red.txt` and `20-revision-green.txt`); post-implementation hardening tests are marked as such, not claimed as pre-implementation red.

## Design call 1 — skill name in routes (built)

- Skill identifier in routes is the service's stored skill `name` (SKILL.md frontmatter `name`, validated `^[a-z0-9]+(?:-[a-z0-9]+)*$`, max 64, not `personal`).
- Verified in `service/services/environment/files.ts` that the materialized skill directory is named after that same stored name (`path()` joins `artifact.name`), so name and directory cannot diverge — no divergence handling needed; the name wins by construction.
- `name` added to list/detail capability payloads, additive only (existing `type`/`path`/`header`/`files`/`text` kept): list skills → `{type, name, path, header}`, llms_txt → `{type, name, path}`; detail adds full `files`/`text`. Service tests and `ARCHITECTURE/environment-service.md` updated.

## Design call 2 — dot-ID concern explicitly dropped as out of scope (no code)

- Per orchestrator steering: `.` / `..` environments are out of scope and need no code. No double-encoding, no helper, no special error path, no `id-` prefix (earlier first-pass `id-` prefix and dot-ID tests were removed).
- Environment IDs are normal values (`web:https://…`, `mac:example-notes`); routes use single-`encodeURIComponent` segments with no prefix, and the client decodes the raw URL segment exactly once (React Router conflates literal `%2F` with `/`). Routing test covers an ordinary encoded ID (`web:qa/a`) plus the distinct-encoding pair (`web:qa/a` vs `web:qa%2Fa`) only. Nothing about dot IDs is recorded in the brainstorm.

## Validation (actual commands, results)

- `cd service && npm test` → 12/12 pass. `cd service && npm run typecheck` → clean (service + scripts projects).
- `cd client && npm run typecheck` → clean. `cd client && npm run build` → success (only the pre-existing react-router `use client` bundler noise).
- Full Playwright `cd client && ROOK_HOME=../.rook-rev ROOK_PORT=17665 npx playwright test` → 12/12 pass (7 `client.spec.ts` + 5 `revision.spec.ts`) against the isolated seeded instance. Recorded in `evidence/20-revision-green.txt`.
- Post-merge-into-branch validation (main `d20712c` merged as `88a6397`, additive planning files only): service 12/12, both typechecks, client build — all pass. Post-merge-into-main validation recorded in the wrap-up report.
- Stale-string sweep: no `Active environments`, `Read-only` chrome, `Inspection does not grant permission`, `id-` routes, numeric capability indexes, chess glyph, teal/slate classes, footer, or materialized paths in list/detail. (`Read-only sample guidance` occurs only as seed *content* inside llms.txt.)

## Fresh independent product QA evidence (separate from the test report)

- Managed demo: `ROOK_HOME="$PWD/.rook-rev" ROOK_PORT=17665 ./scripts/run.sh` + `./scripts/seed.sh`; 3 active seeded envs (`mac:example-notes`, `web:https://docs.example.test` with skill+llms+reminder, `web:https://empty.example.test`). Normal `~/.rook`/port 7665 untouched.
- Live API + client responses verified (`api:200 client:200`); separate Chromium session walked list → environment → skill (guide.md expanded, `<script>` inert) → llms.txt → reminder → metadata; browser `rook.client` diagnostics only (no payloads).
- Screenshots: `evidence/qa-rev-list.png`, `qa-rev-environment.png`, `qa-rev-skill.png`, `qa-rev-llms.png`, `qa-rev-reminder.png`, `qa-rev-metadata.png` (1280×900, visually reviewed against mockups). First-pass shots (`qa-list.png`, `qa-skill.png`, etc.) retained as historical.
- Outage/restart behavior covered by automated tests (retained rows + single failure log + recovery to empty active set); restart-clears-active is established behavior, verified again during the revision green run.

## Reproducible hands-on walkthrough (revised UI, start at http://127.0.0.1:17665/rook/client/environments)

1. **List.** Lavender header with purple rook bird + "Rook"; small "Environments" breadcrumb-title; one compact panel: `mac:example-notes` (`agent skill · 1`), `web:https://docs.example.test` (`agent skill · 1`, `llms.txt · 1`), `web:https://empty.example.test` (`No capabilities`). Click anywhere on the `web:https://docs.example.test` row.
2. **Environment.** Breadcrumb `Environments / web:https://docs.example.test`. CAPABILITIES rows `llms.txt → llms.txt`, `agent skill → documentation`, each with right-aligned `observer supplied`. REMINDERS row `reminder → AGENTS.md`. No paths/contents. Click `documentation`.
3. **Skill.** Breadcrumb `… / documentation`. Truncated path + `Copy path` + `observer supplied`. Header block (`name: documentation…`). FILES connected accordion; click `references/guide.md` — expands inline, `<script>` shown as inert text.
4. **Text artifacts.** Back via breadcrumb; click `llms.txt` row (or visit `…/environments/web%3Ahttps%3A%2F%2Fdocs.example.test/llms.txt`) for plain-text guidance. Click `AGENTS.md` for reminder text. Click `Metadata →` for formatted JSON containing `"readOnly": true`.
5. **Polling (optional).** Leave the list open: refreshes every 5s without flicker/focus loss. Stop the service to see the retained-rows banner; restart recovers to an empty active set by design (reseed to restore).

## Residual risks / limitations

- `Copy path` uses `navigator.clipboard` with no fallback and its value is untested.
- Skill links resolve by name against the fetched snapshot; renamed skills (stale bookmarks) show "Skill not found" — links are not durable across renames.
- No slash-escaping scheme if a future reminder name contains `/` (skill names are constrained single segments by validation).
- Personal artifacts: service preserves seeded personal rows separately, but the client shows `personal` vs `observer supplied` provenance only as a label; approval workflows remain deferred (future card `rook-client-future`).
- The `/.rook-rev/` demo home is git-ignored and stays in the worktree; production `~/.rook`/7665 never touched except for the disclosed incident below.

## Safety incident disclosure (recorded in evidence/README.md; unchanged)

- During the first pass, a red regression invoked seed with actual `~/.ROOK` on case-insensitive macOS; the guard missed the case alias. Seed refused for lack of managed identity before any activation, but created an empty `~/.rook/run` directory. No SQLite/data files changed; port 7665 never contacted.
- Supervisor authorized only `rmdir` of that newly created empty directory after confirming empty/not-symlink; it succeeded. Parent `~/.rook` metadata necessarily changed, so the original no-touch requirement was not fully met during development.
- All guard regressions now run with a simulated temporary HOME (normalized paths, symlink ancestors, case aliases, port 7665) and assert refused seeds create no directories.
