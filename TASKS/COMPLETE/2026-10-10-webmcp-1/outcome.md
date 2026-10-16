# Outcome: WebMCP — 1

Task: [webmcp-1.md](webmcp-1.md)
Completed: 2026-10-14
Worker/session: `worker` stages across the task (section 1, then backend, client,
browser fixture, transport, QA) plus this landing pass in the same
orchestrator-provisioned worktree; no separate review child.

Planning and evidence:
[brainstorm](brainstorm.md), [execution checklist](todos.md),
[prior conversation](prior-conversation.md),
[backend evidence](backend-evidence.md),
[browser feasibility](browser-feasibility.md),
[QA walkthrough](qa-walkthrough.md) and [evidence/](evidence/).

## Result

A live Chrome page's WebMCP tools are discovered by the Rook observer as one
environment capability bundle, persisted raw, materialized into a deterministic
agent skill, and invoked by a real Pi agent through the user's live page session.

- One `webmcp` capability per document/environment. SQLite stores only raw
  `{type, tools}` definitions; the generated skill text is derived on
  activation and never persisted.
- Raw bundle → `SKILL.md` is a pure renderer with byte-for-byte golden tests and
  an inspectable input/output example. The emitted skill is a single file with
  inlined definitions, tool-name sections, and
  `environment_id` → `tool_name` → `args` invocation templates.
- `PUT /rook/environments/activate` merges WebMCP tools by exact name and
  replaces matching ordinary artifacts while preserving omitted ones;
  `POST /rook/environments/activate` keeps snapshot semantics (a supplied bundle
  replaces completely, so tool removal works through full snapshots).
- The observer owns one tab/document per normalized environment identity,
  discovers only the live page's own tools, transfers ownership on
  closure/navigation, and holds a credential-authenticated SSE connection to the
  service. Invocation is HTTP by environment ID, tool name, and arguments.
- Success refreshes environment presence; errors, heartbeats, reconnects,
  snapshots, and expiries never do. Calls are bounded and never replayed.

## Decisions

- Endpoint paths, credential scheme, limits (256 registrations, 128 pending,
  30-second deadline), heartbeat intervals, and handler interfaces were bounded
  implementation choices inside the approved scope.
- **HTTP statuses replace 200-for-everything.** `POST /rook/webmcp/call-tool`
  maps Rook-originated failures to `page_unavailable` 503, `tool_unavailable`
  404, `timeout` 504, `busy` 429, `navigation`/`disconnect` 409/503, malformed
  400, and forged/duplicate results 403/409; a tool that actually ran and
  returned `isError:true` is page-originated (500, or the site's recognized
  code) with the page payload preserved under `pageContent`. Rationale and
  taxonomy in [mcp-http-error-mapping.md](mcp-http-error-mapping.md).
- **Single-file generated skill** replaces the earlier per-tool `references/`
  design; the materialized root is `capabilities/<encoded-id>/webmcp/SKILL.md`
  rather than `.webmcp`. The accepted collision risk with an ordinary skill
  named `webmcp` is covered by a shared-directory behavior test.
- **Narrow transactional v2→v3 migration** of the artifacts table preserves all
  rows, personal identities, constraints, and lifecycle bookkeeping; the version
  changes only on commit and failure rolls back. v1/unknown versions stay
  rejected and startup never deletes database files.
- **Native WebMCP requires Chrome's `--enable-features=WebMCP` flag.** The
  fixture's in-page polyfill installs `document.modelContext` as a main-world
  expando that an isolated-world content script cannot see, so unsupported
  browsers correctly report no tools rather than a failed observation.
- Approval UX remains deferred: tool descriptions are untrusted context, not
  authorization.

## Commits

On branch `webmcp-1`, based at `fc3e0a102bddae730d9cc0adeb1938dedd0cd547`:

- `fab96a3` pure bundle → skill transformation, goldens, and inspectable example
- `6bac06e` bundle persistence, activation merge, generated materialization
- `a364653` client capability views for WebMCP bundles
- `dd85e4a` browser feasibility evidence and deterministic fixture
- `a6b4690` document-owned discovery and authenticated SSE invocation
- `726c26f` transport, ownership, lifecycle and failure documentation
- `919b754` implemented-invocation text and client tool accordion fix
- `263b81c` product QA walkthrough, evidence, and Demo — 1 update
- `c840909` single-file skill and HTTP error-status mapping
- `e46b1f7` rendered/manifested skill evidence and demo-gate updates
- `413bb51` merge of `main` into `webmcp-1` (bookkeeping only, no conflicts)
- closeout commit: outcome record, card state, landing checklist

## Validation

All suites, typechecks and builds re-run on the synced branch on Node `v26.4.0`
after merging `main` (`413bb51`); no interrupted-run logs were trusted. Every
service/observer/fixture test uses temporary homes and ephemeral nonproduction
ports, and production `~/.rook`/port 7665 were never touched.

- Service (`cd service`): `npm ci`, `npm test` **52/52**, `npm run typecheck`,
  `npm run build` — passed.
- Observer (`cd observers/chrome`): `npm ci`, `npm run typecheck`,
  `npm run build`, `npm test` **32/32** — passed.
- Fixture (`cd dev/fixture-site`): `npm ci`, `npm test` **2/2`,
  `npm run typecheck`, `npm run build` — passed.
- Client (`cd client`): `npm ci`, `npm run typecheck`, `npm run build` — passed.
- Client Playwright (`scripts/qa.sh`): **16/16** in an isolated home/logs
  (`/tmp/rook-client-qa-13tM0r`), including the WebMCP rendering regressions.
- Pi plugin (`node --test plugins/pi/tests/extension.test.mjs`): **1/1**.

Real-Chrome product QA is recorded with images and JSON evidence in
[qa-walkthrough.md](qa-walkthrough.md); the fixture is the deterministic
gate and the public demo sites are exploratory.

## Hands-on walkthrough

Reproduce the product behavior from the repository root, using an isolated home
and nonproduction ports (never `~/.rook` or 7665):

```sh
cd dev/fixture-site && npm ci && npm run build && cd ../..
export ROOK_HOME="$PWD/.rook-demo/webmcp-repro/home" ROOK_PORT=17675
export ENVIRONMENT_ACTIVATION_TTL_SECONDS=15 ENVIRONMENT_GC_RUN_PERIOD_SECONDS=1
scripts/run.sh
node dev/fixture-site/server.mjs 17676
```

1. In a dedicated Chrome profile launched with
   `--enable-features=WebMCP`, load the built unpacked observer from
   `observers/chrome/` (see its README), set its service port to 17675, and
   grant access to `http://127.0.0.1:17676`. Do not use the normal profile.
2. Browse `http://127.0.0.1:17676/` and wait for observation; the page header
   reports `WebMCP: native`. No seeding is required.
   `curl -sS http://127.0.0.1:17675/rook/environments` shows
   `web:127.0.0.1:17676` with `llms.txt` and `webmcp` capability chips.
3. Inspect the raw bundle and generated skill:
   `curl -sS 'http://127.0.0.1:17675/rook/environments/detail?environment_id=web:127.0.0.1:17676'`
   returns the raw `webmcp.tools` array plus the generated skill path; open that
   `SKILL.md` and compare it with
   `service/tests/fixtures/webmcp/generated/SKILL.md`. The same content is
   captured in [evidence/observed-bundle.json](evidence/observed-bundle.json)
   and [evidence/generated-SKILL.md](evidence/generated-SKILL.md); raw only
   in SQLite per [evidence/sqlite-artifacts.json](evidence/sqlite-artifacts.json).
4. Invoke through HTTP, or let an agent do it:

   ```sh
   curl -sS -X POST http://127.0.0.1:17675/rook/webmcp/call-tool \
     -H 'content-type: application/json' \
     -d '{"environment_id":"web:127.0.0.1:17676","tool_name":"set_status","args":{"status":"Pi visited the live page","color":"#2e7d32"}}'
   ```

   HTTP 200 with `"isError": false`; the fixture's banner visibly changes. With
   the same exported home/port, `pi -e "$PWD/plugins/pi"` discovers the
   environment from the Rook skill, reads the generated `SKILL.md` and input
   schemas, and calls `query_fixture`/`set_status` the same way — transcript in
   [evidence/pi-tool-transcript.json](evidence/pi-tool-transcript.json).
5. Observe the boundaries: `fail_deliberately` returns `isError:true` (HTTP 500)
   without refreshing presence; unchecking the dynamic toggle removes
   `dynamic_echo`, after which invocation returns `tool_unavailable` (404);
   closing the owner page returns `page_unavailable` (503) while saved tools
   remain readable through detail. Cases in
   [evidence/recovery.json](evidence/recovery.json).
6. Stop only these owned processes: Ctrl-C the fixture, then
   `scripts/run.sh stop` with the same exported home/port.

## Landing record

- `main` synced into `webmcp-1` at `413bb51`; `main` was 18 bookkeeping commits
  ahead (`TASKS/KANBAN/webmcp-1.md` progress log, `TASKS/KANBAN/chrome-side-panel-1.md`,
  `TASKS/WIP/2026-10-12-chrome-side-panel-1/todos.md`, `BACKLOG/external-observers.md`) and
  `webmcp-1` was 10 commits ahead. No conflicts; the branch's implemented
  behavior is unchanged by the sync.
- Merged into local `main` as merge commit `b2c51dd39e27112120fc9e6f7f26ac6ba91e1f25`
  with `--no-ff`; nothing was pushed. The operator's uncommitted
  `BACKLOG/GENERAL.md` and `BACKLOG/environment-service.md` notes were preserved
  byte-identical and still uncommitted. The worktree `.worktrees/webmcp-1` and
  the branch `webmcp-1` are intentionally retained for the parent's cross-task
  worktree audit.
- Re-validated the merged `main` before archiving: service `npm test`
  **52/52**, `npm run typecheck`, `npm run build`; observer typecheck/build and
  `npm test` **32/32**; `scripts/qa.sh` Playwright **16/16** in an isolated home
  (`/tmp/rook-client-qa-7NDLy7`).
- The official card and planning artifacts were archived into
  `TASKS/COMPLETE/2026-10-10-webmcp-1/`: the card (`webmcp-1.md`) and `outcome.md` beside the
  planning and evidence artifacts (`brainstorm.md`, `todos.md`, `evidence/`,
  `images/`, and the checkpoint notes), per the markdown task-directory adapter;
  the card's status is `done`. Relative links in the card, outcome, brainstorm,
  qa-walkthrough, and todos were repointed at the new locations, as were the
  board's references to the moved card and walkthrough in
  `TASKS/KANBAN/demo-1.md` and `TASKS/KANBAN/chrome-side-panel-1.md`; the flat
  layout keeps the artifacts' existing `../../../service/...` links valid, which a
  nested `WIP/` level would have broken.

## Residual risks

- Native WebMCP is gated on Chrome's local `--enable-features=WebMCP` Origin
  Trial flag; other browsers and unflagged Chrome correctly report no tools, so
  the feature is inert rather than degraded there.
- Public WebMCP demo sites are exploratory; their availability and tool surface
  may change, and the fixture remains the stable pass/fail gate.
- Approval UX is deferred, so any live page's tool descriptions are untrusted
  context and same-user local processes/installed extensions remain trusted.
- Suspended or discarded tabs cannot guarantee continuous availability, and a
  timeout or disconnect cannot prove rollback of an already-executed side effect.
- After a service port change, previously materialized skills keep the old port
  until the next activation regenerates them.
