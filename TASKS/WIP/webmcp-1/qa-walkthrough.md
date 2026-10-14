# WebMCP — 1 product QA walkthrough

Official task: [webmcp-1.md](../../KANBAN/webmcp-1.md)
Planning directory: `TASKS/WIP/webmcp-1/`
Related evidence: [brainstorm](./brainstorm.md), [browser feasibility](./browser-feasibility.md), [backend evidence](./backend-evidence.md), [section-4/5 transport notes](./todos.md)

This records the requested real-Chrome → observer → Rook → Pi product QA (todo section 6) and the durable-documentation pass (section 7). It is reproducible evidence, not a substitute for the automated suites. Photos live in [`images/`](./images/); their text was independently re-verified (OCR) before committing, and any capture that did not match its step was re-taken.

## Setup

All work used an isolated worktree home and nonproduction ports; normal `~/.rook` and port 7665 were never touched.

- `ROOK_HOME=$PWD/.rook-demo/webmcp-final/home`, service port `17675`, fixture port `17676`.
- Service started with `ROOK_HOME`/`ROOK_PORT` overrides and `ENVIRONMENT_ACTIVATION_TTL_SECONDS=15`, `ENVIRONMENT_GC_RUN_PERIOD_SECONDS=1` for the expiry/restart checks (see `scripts/run.sh`).
- Fixture served from `dev/fixture-site` (`node server.mjs 17676`), built with `webmcp-react@1.2.1` + React 19.
- Dedicated Chrome 155 profile (`.rook-demo/webmcp-final/chrome-profile`) launched headed with `--enable-features=WebMCP` (the Origin-Trial local flag), the unpacked observer from `observers/chrome/` loaded, and its service port configured to `17675`.
- No manual seeding for the core proof: the observer discovered the page. Chrome automation used CDP only for screenshots/toggling/navigation; every tool call went through the real `POST /rook/webmcp/call-tool` HTTP route (no Playwright tool-execution path).

## Validation commands and results

Re-run fresh after the operator machine slept; no interrupted-run log was trusted.

- Service (`cd service`): `npm test` **51/51**, `npm run typecheck` passed, `npm run build` passed (Node v26.4.0).
- Observer (`cd observers/chrome`): `npm run typecheck` passed, `npm run build` passed, `npm test` **32/32**.
- Fixture (`cd dev/fixture-site`): `npm test` **2/2**, `npm run build` (typecheck + vite) passed.
- Client (`cd client`): `npm run typecheck` passed, `npm run build` passed.
- Client Playwright (`scripts/qa.sh`): **16/16** including the WebMCP rendering regressions and the single-disclosure-marker assertions.
- Pi plugin (`cd plugins/pi && node --test tests/extension.test.mjs`): **1/1**.

## Walkthrough

Environment ID under test: `web:127.0.0.1:17676`. Persistent tools: `query_fixture`, `set_status`, `fail_deliberately`; `dynamic_echo` appears only while its toggle is on.

### 1. Native fixture discovery

![01-native-fixture.png](images/01-native-fixture.png)

The fixture page reports `WebMCP: native` (real `document.modelContext`, not the in-page library polyfill), lists the three persistent tools plus the dynamic-registration toggle, and shows the initial `idle` status banner. This is the starting point for observation.

### 2. Observer activates the environment

![02-active-environment.png](images/02-active-environment.png)

The Rook client list shows `web:127.0.0.1:17676` with both `llms.txt` and `webmcp` capability chips. The observer discovered the page's native tools and reported the environment without any seeding.

### 3. Generated bundle in the client

![03-webmcp-bundle.png](images/03-webmcp-bundle.png)

The `/webmcp` detail view renders the bundle header/path (`observer supplied` provenance) and the tool accordions. `query_fixture` shows its description and full input schema (`required: query`, optional `limit`). This is inspection only, not a browser invocation UI.

### 4. Raw-to-skill transformation (John's QA check)

The raw persisted bundle and its generated skill are the inspectable transformation example:

- ![10-raw-bundle.png](images/10-raw-bundle.png) — raw `{type:"webmcp", tools:[...]}` definitions exactly as observed.
- ![09-generated-skill.png](images/09-generated-skill.png) — the deterministic `SKILL.md` with YAML frontmatter, the implemented invocation contract, per-tool definitions, and exact `POST /rook/webmcp/call-tool` templates.

SQLite stores only the raw bundle (evidence [`sqlite-artifacts.json`](evidence/sqlite-artifacts.json)); the generated single-file skill exists only as `webmcp/SKILL.md` under the materialized environment directory (no `references/` files). The observed bundle and materialized skill are also captured as [`observed-bundle.json`](evidence/observed-bundle.json) and [`generated-SKILL.md`](evidence/generated-SKILL.md).

### 5. Real Pi discovery and invocation

A real Pi session (Rook plugin at `plugins/pi`, same `ROOK_HOME`/port) was asked to discover the environment and use its tools. It read the Rook skill, listed environments, read the generated `SKILL.md` and input schemas, then called `query_fixture` and `set_status` through the real HTTP route. Full transcript: [`pi-tool-transcript.json`](evidence/pi-tool-transcript.json); final answer: [`pi-final.md`](evidence/pi-final.md).

![04-pi-mutation.png](images/04-pi-mutation.png)

After the calls, the fixture's visible banner reads `Pi visited the live page` and the query panel shows `Last query: "quokka" - 1 result(s) · Quokka (marsupial)`. The agent both read structured data and visibly mutated the page UI through Rook.

### 6. Error-as-result and presence non-refresh

`fail_deliberately` returned `isError:true` with structured content, and the lifecycle counters did not change (asserted in [`recovery.json`](evidence/recovery.json)).

![05-deliberate-error.png](images/05-deliberate-error.png)

The fixture shows `Tool returned isError=true (executions: 1)`. Failed calls do not refresh presence.

### 7. Dynamic registration and removal

Toggling the fixture's dynamic tool registers `dynamic_echo`; the bundle snapshot updates to four tools and the client reflects it. Calling it returns the echoed text; unchecking removes it and the next call fails with `tool_unavailable`.

![06-dynamic-tool.png](images/06-dynamic-tool.png)

The client now lists `dynamic_echo` alongside the three persistent tools.

### 8. Single-owner handoff

A duplicate tab for the same identity opened. The original owner still received calls (`Original owner still receives calls`); after it closed, ownership transferred and the duplicate inherited the connection.

![07-owner-transfer.png](images/07-owner-transfer.png)

The duplicate's banner reads `Duplicate inherited ownership` — the transferred owner executed the call.

### 9. Presence expiry, reactivation, and restart recovery

After the TTL elapsed, the environment left the active list (presence expired) even though the owner connection stayed open. A successful `query_fixture` reactivated it (session counter incremented). The service was then stopped and restarted: active presence came back empty, the saved bundle/skill remained, and the observer reconnected so a `set_status` call succeeded.

![08-restart-recovery.png](images/08-restart-recovery.png)

The banner reads `Recovered after service restart`, and the query panel still shows the earlier `quokka` result.

### 10. Page closed

After closing the owner, a call returned `page_unavailable` with the descriptive message "No live owner page connection. Saved capabilities do not imply a page is available." The three saved tools remained readable via detail (saved ≠ available).

## Public demo sites (exploratory)

Reachable and verified native in the dedicated QA Chrome (not the deterministic gate):

- `https://agentcathq.github.io/webmcp-react/playground/` — WebMCP Wordle, `WEBMCP ACTIVE`, tools `slow_hint` and `start_game`.

  ![11-public-wordle.png](images/11-public-wordle.png)
- `https://googlechromelabs.github.io/webmcp-tools/demos/pizza-maker/` — Chrome Labs PizzaMaker, seven native tools; required an explicit local-network-access grant in the QA profile.

  ![12-public-pizza.png](images/12-public-pizza.png)

Recorded in [`public-sites.json`](evidence/public-sites.json). A privacy pass reloading the pizza page observed no console errors or request failures ([`public-network.json`](evidence/public-network.json), empty). Public-site availability is exploratory; the fixture remains the deterministic pass/fail gate.

## Self-review

Every image was opened and verified against its step by OCR text extraction before commit; captures that did not match were re-taken (the generated-skill/raw-bundle and bundle-detail images were re-captured after the initial pass). Each photo above shows the state its step claims: native fixture, active environment, bundle detail, Pi-mutated UI, deliberate error, dynamic tool, owner transfer, restart recovery, generated skill, raw bundle, and both public sites.

## Residual risks / limitations

- Native WebMCP requires Chrome's local `--enable-features=WebMCP` flag (Origin Trial); version alone is insufficient, and the fixture's polyfill is invisible to the isolated-world observer, so unsupported browsers correctly report no tools.
- Public demo sites are exploratory: their availability and tool surface may change. The fixture is the stable gate.
- Approval UX remains deferred; tool descriptions are untrusted context, not authorization.
- Suspended/discarded tabs cannot guarantee continuous availability; a timeout/disconnect cannot prove rollback of an already-executed side effect.
