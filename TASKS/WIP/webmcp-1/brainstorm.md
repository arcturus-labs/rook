# Brainstorm: WebMCP — 1

Official task: [webmcp-1.md](../../KANBAN/webmcp-1.md)
Planning directory: `TASKS/WIP/webmcp-1/`
Execution plan: [todos.md](./todos.md)
Status: brainstorming closed; user approved execution-plan generation. Plan written; independent fresh-context review pending. No implementation dispatched.

Consolidated from a ChatGPT conversation and follow-up discussion. The linked conversation could not be retrieved directly (ChatGPT share pages render client-side); the user pasted its content into chat. This document records the resulting decisions and open questions. Preserve these decisions when preparing the execution plan.

## Background and authority

- Canonical authority is the W3C Web Machine Learning Community Group (WebML CG): the [WebMCP specification](https://github.com/webmachinelearning/webmcp) first, GitHub issues as the record of evolving design, Chrome developer docs for implementation status.
- As of October 2026, WebMCP is a Community Group Draft Report, not a W3C Standard or on the Standards Track. Browser support is evolving; use feature detection.
- WebMCP borrows MCP's tool concepts but is browser-native: pages expose tools via `document.modelContext` (imperative `registerTool()` or declarative form annotations). Tools execute as page JavaScript with the site's session. A separate traditional MCP server is complementary, not interchangeable.
- Relevant spec proposals: reactive state streaming / resource subscriptions (#151, backlog), app-to-agent initiation (#242), persistent tools across navigation via workers (#212, proposal), sampling (#148). None are assumed available.

## Selected shape for Rook

WebMCP is one more capability kind attached to an environment, alongside skills and llms.txt. Discovery rides the existing observer path; invocation rides a new service endpoint that proxies through the observer to the live page.

- **No third-party bridge dependency.** The bridge ecosystem is solo-maintainer experiments (`nathan-gage/webmcp-bridge`: 1 star, stale since Feb 2026; `holon-run/webmcp-bridge`: 28 stars, single maintainer, quiet since Apr 2026). The only healthy repo (`agentcathq/webmcp-react`, 85 stars, org-backed) is a site-side toolkit, not a bridge. Build the thin path ourselves; treat any borrowed code as vendored.
- **No local MCP shim yet.** Deferred; revisit only when a real MCP-native consumer needs it. The HTTP endpoint keeps scriptability (`curl`) and avoids the running-session tool-injection problem: the agent's capability surface never changes mid-session because discovery returns data, not new harness tools.
- **No Playwright execution path.** Playwright launches its own browser context (separate login) and its `page.webmcp` API is experimental. The user's real logged-in browser session is the execution site.
- **Demo requires real invocation**, not just discovery: the agent calls a site tool through Rook and gets a structured result back.

## Architecture sketch (to validate in planning)

1. **Observer (Chrome extension)** detects `document.modelContext` tools on the focused page, per hierarchy level, and reports them with each activation. Content scripts (page-lived, not worker-lived) hold a persistent SSE connection to the service for tool-call dispatch; results POST back. Rationale: MV3 workers suspend and cannot be woken by the service; content scripts live as long as the page. Page closed = no connection = descriptive "page not open" error.
2. **Service** persists tool definitions as environment capabilities, materializes **deterministically generated skill files** (SKILL.md + YAML frontmatter + references) teaching the agent each tool's name, description, input schema, and exact HTTP invocation. Regenerate on re-observation; files persist after page close but invocation then fails descriptively.
3. **New endpoint** (name TBD): `callTool(environment_id, tool, args)` over HTTP. The service forwards to the observer connection for that environment; the page executes with its own session/auth; the result returns to the agent. Auth is preserved because execution stays in the user's browser session — identical properties to a local-MCP bridge, but inside Rook's approval/logging boundary.
4. **Errors as results, not HTTP failures.** Page closed, tool unregistered, navigation mid-flight: these return as the tool call's result, descriptive enough for the agent to reason ("page X no longer open; saved capabilities remain"). The HTTP call itself succeeded. This mirrors MCP's `isError` convention.

## Agreed data model (user decisions)

- **Probe only the open page.** Unlike `llms.txt` discovery, which traverses ancestors, WebMCP tools can only execute in a live open document. Probing ancestor URLs is meaningless — those pages aren't open, so their tools can't run. The observer interrogates `document.modelContext` on the focused page only.
- **Wire format is raw tool definitions, not skill-shaped.** On activation the observer packages everything extractable from the page's registrations — tool names, descriptions, input schemas, and any reference docs/prompts the standard exposes — and sends that to the service. It does not look like an agent skill at that point.
- **Materialization renders it as a skill.** The service presents the persisted definitions to the agent as a deterministically generated skill: YAML frontmatter, tool list converted to `callTool` invocations through the environment service, reference docs as skill references. This is how the agent discovers the schema.

## Scope notes

- Tools are document-bound: full navigation loses registrations; client-side route changes keep them. Tool availability ≠ environment active-list membership (the 10-minute lifecycle TTL outlives any tab). The endpoint must distinguish "environment known" from "page currently available."
- Push/subscriptions are out of scope: no proactive data notification or agent-initiated subscription primitive exists in the spec. `toolchange` is availability-only, not a data channel.
- Site tool quality (descriptions, schemas) is the site author's; Rook passes it through into generated skills.
- Approval boundary: website-provided tools are context, never authorization. User approval for actions is required per the environment-offer direction; exact UX deferred but must not be silently skipped.

## Round 1 — High-level unresolved issues

Answer inline; unknown is fine. Recommendations are proposals, not requirements.

1. **Question:** Which demo site and action? The ChatGPT thread suggests starting with a Chrome Labs demo (flight search, pizza configurator, etc.) via a bridge experiment. For Rook's first invocation, a read-only tool (search/query) keeps approval trivial. Recommendation: pick one read-only action on a public demo page; defer authenticated/write actions until the approval story exists. Which site/action, and is read-only acceptable for the first slice?
   **Answer:** Now I'd like to make an addition to our test harness web service stub. I would like it to create its own web MCP via agentcathq/webmcp-react And it should be just something simple. But at the time of QA I also want you to show me some of the demo sites that are online which already use Web MCP. 

2. **Question:** How should WebMCP tools appear in the environment data model? Recommendation: a new capability type (e.g. `webmcp_tool` or a generated `skill`) reported per hierarchy level like `llms_txt`, with tool name, description, and input schema persisted; the service generates the invocation skill files deterministically from these. Does that match your mental model, or should raw tool definitions and generated skills be stored separately?
   **Answer:** A web MCP service needs to have the same level of granularity as an agent skill. I like the idea of having a new type, WebMCP, but I don't want each tool to be its own independent item on the same level as an agent skill. It needs to be a bundle. The whole bundle is the web MCP capability. The generated skill should not be saved in disk anywhere, like in the SQLite. whenever we save the MCP definitions, it needs to be stored in a format that describes whatever web MCP has. But when it's materialized, I want to take that format and create it into something that is like an agent skill. And as another quality assurance check, I want to know what this transformation looks like. Maybe we even work on the test-driven development for that first.

3. **Question:** Confirm the transport: page-held SSE connection from a content script for service→page tool dispatch, results via POST. This needs content-script injection (fits the existing `<all_urls>` + per-site grant model) and reconnect/backoff logic. Any objection, or a reason to prefer WebSocket (bidirectional) over SSE + POST here?
   **Answer:** I think what you said makes sense.

4. **Question:** The periodic 60s reactivation re-reports the focused page. Should WebMCP tool definitions refresh on that same cadence (cheap: definitions are small), or only on focus/navigation events? Stale definitions risk invoking tools the page has unregistered. Recommendation: refresh definitions on every observation, regenerate skill files when changed.
   **Answer:**The environment is reactivated if it is still in focus after the reactivation period. The things that are activated are environments. Tool definitions are a piece of a capability, and there's no notion of activating a capability and definitely no notion of activating a tool, and there doesn't need to be because it's only environments if. A tool is called inside a particular web MCP, then it makes sense to reactivate the environment that it lives within, that web page.We should probably incorporate that. One thing that I'm curious about is if the web page is open for an extremely extended period of time, like hours or days, then Then will a request to call a web MCP tool be honored? Will that communication pipeline still be open? Is this a danger that we need to resolve?

5. **Question:** For the demo, is user approval for the tool call itself required, or is read-only invocation pre-approved with approval UX deferred to the environment-offer work? Recommendation: read-only demo tools execute without a per-call prompt, but the plan must state this explicitly and keep write/actions gated later. Sensitive-query logging rules apply to tool args/results in diagnostics.
   **Answer:** Approval UX is pre-approved. We'll deal with user approvals later. I don't want you to think about them anymore during this brainstorming.

6. **Question:** Chrome 146+ is required for `navigator.modelContext` (per bridge docs). What is our minimum Chrome version and fallback when the API is absent — silently report no tools, or surface "WebMCP unsupported" in diagnostics? Recommendation: feature-detect, report no tools, log one diagnostic line; never fail the observation.
   **Answer:** Report No Tools.

## Round 2 — Bundle, invocation, and QA

Answer inline; unknown is fine. Recommendations are proposals, not requirements. Approvals are fully deferred per Round 1 and are not raised here.

1. **Question:** When the page re-registers different tools (dynamic registration is normal — e.g. checkout tools appearing late), do we replace the whole `webmcp` bundle or diff individual tools? And does any definition change regenerate the skill files, or only additions/removals? Recommendation: replace the whole bundle, regenerate on any change — definitions are small and whole-replacement avoids merge semantics entirely.
   **Answer:** Right now the activate endpoint is a post request. Let's add a put request to that same endpoint and the semantics would be whatever is currently in that environment. The arguments that we're adding this time for capabilities or reminders or whatever are additory, they combine with whatever's already there. And so for the MCP tool stuff, this just means adding another MCP tool to the existing web MCP stuff for this page. If it's something that has the exact same name as something else that was there before, then the information gets overwritten. For example, if a web MCP has a different definition of a tool that already exists, then the new definition gets interpolated into the old representation of the WebMCP data structure Note that this all needs to be pretty modular, so we need to have a different code component for each type. And it probably needs to have a standard interface for making upserts. I just want to make sure this isn't all floating around in in one big long code file, Especially as we add new types of capabilities or reminders.

2. **Question:** A page tool named `search` becomes callable as what? Recommendation: `callTool` takes `(environment_id, tool_name, args)` so page names pass through untouched — no namespacing needed since the environment ID already scopes them. The generated skill documents the exact call per tool. Agree, or do tool names need sanitizing/mapping for shell/skill safety?
   **Answer:** Agreed, I like your idea.

3. **Question:** If a page sits open for hours/days (your Round 1 Q4 follow-up), the content-script SSE connection can drop from network interruptions, laptop sleep, or service restarts. Recommendation: content script reconnects with backoff and re-registers on reconnect; the service treats a missing connection as "page not currently available" rather than queuing; a `callTool` to a disconnected page returns the descriptive error without re-triggering observation. Sound right, or should the service attempt to wake/re-observe first?
   **Answer:** I think that sounds right, but I want to keep track of how often a disconnect happens and what's a good way of knowing to reconnect. Will the JavaScript that's running the SSE connection know that the SSE has been dropped and it can just reconnect right there? Or do we need something else?

4. **Question:** What should the fixture's demo tools be? Recommendation: three tools exercising the interesting shapes — one read-only query with required/optional params, one that mutates visible UI (proves agent-directed UI), one that returns an error (proves error-as-result) — plus dynamic registration (a tool appearing after some interaction) to exercise bundle replacement. Too much, or the right coverage?
   **Answer:** Sounds good.

5. **Question:** For live-site QA: what Chrome version are you running (146+ needed for `navigator.modelContext`)? And should the QA checklist require a specific live site, or "any reachable WebMCP page" with the fixture as the deterministic pass/fail gate? Recommendation: fixture is the gate; live sites (e.g. the `webmcp-react` Wordle playground) are exploratory confirmation.
   **Answer:** I'm running up-to-date Chrome. 155

6. **Question:** A successful `callTool` reactivates its environment (refreshing the lifecycle timestamp), per your Round 1 Q4 answer. Should a *failed* call (page closed, tool unregistered) also refresh presence, or leave the timestamp untouched so expiry proceeds? Recommendation: leave untouched — a failed call is evidence the page is gone, not present.
   **Answer:** I agree.

## Round 2 follow-up — Update semantics

User confirmed:

- The observer uses existing POST replacement semantics for complete snapshots, allowing unregistered tools to be removed. PUT is reserved for partial additions/updates.
- PUT replaces matching capabilities/reminders using their existing identities and preserves omitted entries. Within a WebMCP bundle, tools merge by name, replacing matching definitions.
- Upsert behavior is modular, with type-specific components behind a standard interface rather than one growing conditional implementation.

SSE clarification shared with the user: native EventSource reports detected disconnects and automatically reconnects. Heartbeats and a stale-connection watchdog are proposed for silent failures; track disconnect/reconnect counts and downtime without logging tool arguments/results. Suspended pages cannot guarantee live connectivity and must recover when execution resumes.

## Round 2 follow-up — Duplicate-tab ownership

User accepted one owner tab per URL for now:

- The first eligible tab owns the WebMCP script/connection; duplicate tabs do not receive that WebMCP script.
- Ordinary environment observation is unchanged.
- If the owner closes or navigates away, the observer transfers ownership to an eligible already-open duplicate and injects there.
- Each invocation is bound to the owner document. Do not automatically retry on another tab if that document disappears mid-call.

## Final agreement and implementation clarifications

The user accepted the duplicate-owner rule and explicitly approved closing brainstorming and writing the execution plan. The orchestrator considers the product decisions sufficient for that plan. `todos.md` now contains the ordered implementation and QA checklist; dispatch and implementation have not happened.

Later answers and this section supersede earlier proposals, including whole-bundle PUT replacement, per-tool capabilities, and approval-UX discussion. Approval UX is deferred, not an additional planning question.

Code inspection correction: existing POST is additive across artifact identities; it replaces supplied matching artifacts, not the whole environment. Preserve this compatibility. POST of a WebMCP bundle replaces that bundle's definitions (including an explicit empty tool list); PUT merges tools by name. Omitted artifacts remain untouched for both methods. This implements snapshot removal without deleting unrelated skills/reminders or personal content.

Upstream documentation inspected during plan preparation:

- https://github.com/webmachinelearning/webmcp describes `document.modelContext.getTools()`, `executeTool()`, and `toolchange`; discovery includes window handles that must not be serialized, and may include same-origin frames that must be filtered to the owning page for this slice.
- https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md documents a Chrome origin trial and `about:flags#enable-webmcp-testing` for local development. Chrome version alone is not proof of enabled support.
- https://github.com/agentcathq/webmcp-react describes React 18+, a provider with a fallback polyfill, and current document.modelContext APIs. Its polyfill means fixture success alone does not prove native browser support. Earlier navigator.modelContext/version claims are historical assumptions, not compatibility requirements.

Runtime browser support and page-held SSE across the loopback boundary remain explicit technical verification gates, not completed QA. Stop and report if they invalidate the selected architecture; do not silently substitute a bridge or Playwright execution path.

Implementation defaults: use existing normalized environment identity consistently for ownership/routing (including query/fragment variants); keep calls bound to one owner document; no replay after timeout/disconnect. Reconnects and definition maintenance must not independently keep unfocused environments active. Heartbeats/watchdog and privacy-safe reconnect metrics are the planned reliability approach.

Acceptance criteria:

- One persisted raw WebMCP bundle produces a deterministic, inspectable agent skill at materialization time, with no generated skill copy in SQLite.
- POST snapshot replacement and PUT modular upsert semantics work without unrelated artifact loss.
- A live supported page is discovered and invoked through observer → service → Pi, using the owner document's session; successful calls reactivate environments, errors do not.
- Dynamic registration/removal, duplicate-tab transfer, missing pages, navigation, disconnects and service restart behave predictably without automatic action replay.
- Existing observation/lifecycle, privacy, permissions, and filesystem safeguards remain intact.
- Automated tests plus real Chrome/Pi fixture QA demonstrate query, visible mutation, error and recovery behavior; John sees the raw-to-skill transformation and reachable public demo sites. Public-site availability is exploratory; the fixture is the deterministic gate.

Out of scope: approval UX, third-party bridge dependency, local MCP shim, Playwright tool execution, ancestor WebMCP probing, background/service-worker site tools, proactive resource subscriptions, and general client redesign.

Readiness: requirements brainstorming complete; execution plan prepared for review. Clean committed main, worktree provisioning, and browser feasibility evidence remain required at their respective gates.
