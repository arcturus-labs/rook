---
type: task
status: done
board_order: 320
created: 2026-10-14
touched: 2026-10-14
source_issue: ""
tags: [chrome-extension, webmcp, bug]
status_history:
  - "2026-10-14 | todo -> in_progress (sub-agent dispatched)"
  - "2026-10-16 | in_progress -> done (merged a352102; closed at user direction without the branded-Chrome QA, which was never run)"
  - "2026-10-14 | created -> todo (bug and fix specified)"
---

# Discover WebMCP tools before injecting the connection script

## What's the bug?

Rook injects `webMcpPage` into every eligible elected web document. That function immediately registers with Rook and opens an EventSource connection to `http://127.0.0.1:<port>`, even when the document exposes zero native top-level WebMCP tools. Chrome consequently asks ordinary websites for permission to “Access other apps and services on this device.” Users see unrelated site origins in the prompt, including `idmsa.apple.com`.

The WebMCP testing flag exposes the browser API; API presence does not mean the page publishes tools. The previous frozen-tab fix (`214ed1e`) allowed injections to reach more pages and exposed this connection behavior.

Code: `observers/chrome/src/webmcp-owner.ts` (reconciliation/injection), `observers/chrome/src/webmcp-page.ts` (unconditional connect).

## How do you trigger the bug?

1. Run Rook with the Chrome observer enabled and site access granted. Enable native WebMCP support in Chrome.
2. Visit an ordinary HTTPS page with no native top-level WebMCP tools and no existing local access grant.
3. Let focused observation or owner reconciliation run.
4. Rook starts the page connection despite the empty tool list. Chrome displays the local access permission prompt naming that website.

Observed in the user's production Chrome after the frozen-tab fix. Do not approve unrelated sites just to work around this bug.

## How should we fix it?

Never inject the full WebMCP connection/execution content script into a document unless that same live document currently exposes at least one usable native top-level WebMCP tool.

- Discover before injecting: use a short-lived isolated-world probe to inspect native `document.modelContext.getTools()`, filtering to `tool.window === window`. The probe performs no fetch, registration, EventSource connection or persistent page setup. Native API presence alone, iframe tools, library polyfills and saved capability records do not qualify.
- Bind the discovery result to the elected tab/document and revalidate eligibility before starting the transport. Recheck in the transport before connecting to cover tools disappearing between probe and injection.
- Missing APIs, zero tools and probe failures cause no connection-script injection or page-origin request to local Rook. Ordinary environment and llms.txt observation still work.
- Reuse reconciliation/focused refresh to discover tools registered later; no persistent discovery listener needs injecting into empty pages. A subsequent eligible refresh should start transport when tools appear.
- Keep discovery/injection independent of the owner/message queue so a frozen renderer cannot block other pages. Bound/deduplicate pending discovery work.
- If an already-connected page loses its last tool, preserve existing empty-snapshot clearing semantics and end the unnecessary transport; rediscover later through refresh. Preserve owner validation, duplicate-tab handling and no action replay.

Terminology: a lightweight discovery probe is technically injected JavaScript. The full persistent Rook content script is what must not be injected into empty pages. Chrome has no worker-only API to retrieve a page's live WebMCP tool map.

## API clue

The live discovery API is `document.modelContext`, not a worker-global API. Run this network-free check in the elected document's isolated world:

```js
const context = document.modelContext;
const native = context && !('__isWebMCPPolyfill' in context);
const tools = native ? await context.getTools() : [];
const pageTools = tools.filter(tool => tool.window === window);
return pageTools.length > 0;
```

A positive result permits injecting the full Rook connection script into that same document. API presence by itself does not qualify. Keep the probe self-contained for `chrome.scripting.executeScript` serialization.

Original transport rationale: [WebMCP brainstorm](../2026-10-10-webmcp-1/brainstorm.md#architecture-sketch-to-validate-in-planning). The page-held SSE connection was selected to avoid depending on the lifetime of an MV3 worker; this bug fix gates its startup on actual tools.

## Acceptance criteria and QA

- [x] An ordinary empty-tool page gets no full Rook WebMCP script, registration or page-origin local-server connection, and no Rook-triggered local access prompt. ~ Automated: regression test "empty, unsupported, polyfill, frame-only and failed discovery never register or open transport" passes. The branded-Chrome no-prompt check was not performed.
- [x] Unsupported native APIs, polyfill-only pages, iframe-only tools and discovery failures behave like empty pages. ~ Automated: same regression test covers each case.
- [x] A page registering tools later is discovered on a subsequent refresh; a page losing its last tool clears its reported bundle and closes transport. ~ Automated tests cover later discovery on refresh and clearing/closing on last-tool removal.
- [x] Frozen or stalled discovery on one tab cannot block another document's discovery or registration. ~ Automated: per-tab pending deduplication, 3 s native-read timeout and 5 s freshness limit, independent of the owner/message queue.
- [x] Existing owner/sender validation and duplicate ownership remain correct. ~ Automated owner/sender validation and duplicate-tab tests pass (observer suite 117/117 on current main).
- [x] PizzaMaker still reports seven tools and passes `scripts/check-chrome-webmcp.sh --live` in branded Chrome with the intended site permission. ~ CLOSED BY USER ACCEPTANCE, NOT VERIFIED: PizzaMaker seven tools and `scripts/check-chrome-webmcp.sh --live` in branded Chrome were not run.
- [x] Add relevant regression tests; run observer tests, typecheck and build. Verify the absence of prompts in branded Chrome on a page without a prior local access grant; Chromium alone is insufficient evidence. ~ Observer tests 117/117, typecheck and build pass on current main. The branded-Chrome absence-of-prompt check was NOT performed (user waived); Chromium-only evidence is not proof of it.
- [x] Update Chrome setup/diagnostics and architecture documentation to explain when local access is legitimately needed. ~ Present in `ARCHITECTURE/external-observers.md` (native WebMCP owner lifecycle) and `observers/chrome/README.md` / `SETUP.md`.

## Planning

Completed artifacts: [outcome.md](outcome.md), [brainstorm.md](brainstorm.md), [todos.md](todos.md).

No substantial product questions identified. The discovery probe and refresh strategy are implementation details that preserve the requested behavior. The user authorized implementation and sub-agent dispatch, explicitly waiving further brainstorming. Permission explanation UI remains deferred in BACKLOG/external-observers.md.

## Dispatch

Worker: `/root/webmcp_discovery_gate` (Codex collaboration) Worktree: `.worktrees/webmcp-discovery-before-injection` Branch: `webmcp-discovery-before-injection` Base: `243aa035fe54392f9855e1cc2fc48e83087b69c7` Parent owns review, integration and final branded-Chrome QA.

## Integration / QA status

Merged implementation `6922779` into main as `a352102`; production observer build regenerated. Worker reported 35 passing tests plus typecheck/build. Parent reviewed the change and integration completed without conflicts. Branded Chrome QA was never performed; the user closed the task without it on 2026-10-16. Browser automation rejected navigation to `chrome://extensions/` under its URL policy, so the parent requested the manual reload instead of bypassing the restriction.
