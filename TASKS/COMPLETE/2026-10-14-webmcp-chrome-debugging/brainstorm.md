# Brainstorm: Diagnose WebMCP discovery failure in Chrome

Official task: [webmcp-chrome-debugging.md](webmcp-chrome-debugging.md)
Planning directory: `TASKS/COMPLETE/2026-10-14-webmcp-chrome-debugging/`
Execution plan: [todos.md](./todos.md)
Status: complete

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details and problem context

Rook's Chrome observer detects ordinary web environments, but the user's Chrome session does not show WebMCP capabilities on public demo sites, despite Chrome's WebMCP testing flag being enabled and the pages exposing native tools.

Affected demos:

- https://googlechromelabs.github.io/webmcp-tools/demos/pizza-maker/
- https://agentcathq.github.io/webmcp-react/playground/

The user confirmed that `document.modelContext.getTools()` returns seven PizzaMaker tools and that Rook has site access enabled. Rook activates environment records, but a direct query to the running service previously returned empty `capabilities` arrays for the demos.

The key diagnostic boundary is not yet crossed: owner election has been observed working, but it remains unproven whether Rook's injection executes in the user's Chrome and whether a resulting page-side message is accepted and persisted.

## Evidence and work to date

- The user's extension service-worker console queried three complete PizzaMaker tabs; all had the exact demo URL and origin permission.
- `chrome.storage.session.get('webMcpOwners')` showed PizzaMaker elected with a document ID (including a later owner at tab ID `987324392`). The existence of an owner record proves election state was stored; it does **not** prove injection or registration succeeded.
- The PizzaMaker DevTools Console context dropdown showed `top`, the site context, DevTools Performance Metrics, and React Developer Tools, but no Rook context. This suggests no Rook content-script context was present in that document at the time. It does not on its own identify why.
- Prior service-worker logs had lifecycle/probe/activation entries but no WebMCP register/snapshot logs. The service environment detail response was empty for WebMCP capabilities at that time.
- A Playwright test with unbranded Chromium, WebMCP enabled, Rook loaded, multiple tabs, duplicates, and focus changes successfully discovered tools. This does not establish behavior in branded Chrome.
- An attempt to use Playwright with branded Chrome did not expose an extension service worker. This automation issue is not evidence about the user's manually loaded extension.
- Online research found Google's [example WebMCP extension](https://github.com/GoogleChromeLabs/webmcp-extension). Its manifest declares a `document_start` content script for all frames, and its worker injects the content-script file into tabs already open on install/reload. The content script reads `document.modelContext`. This is a useful comparison, not a confirmed fix. See also [Chrome's WebMCP guide](https://developer.chrome.com/docs/ai/webmcp) and [Model Context Tool Inspector](https://github.com/beaufortfrancois/model-context-tool-inspector).
- The current checkout has additional injection-result and runtime-message logging in `observers/chrome/src/webmcp-owner.ts`, `webmcp-page.ts`, and `worker.ts`. The new diagnostic output from the user's Chrome has not yet been received. Typecheck, build, and 32 observer tests passed after the changes.

## Hypotheses to test (not established facts)

- `chrome.scripting.executeScript` is rejected, returns no result, targets a different document, or otherwise fails to start Rook's function in the user's Chrome.
- The function starts but sees no native WebMCP context, has an identity/frame validation mismatch, or fails before sending a runtime message.
- A runtime message reaches the worker but is rejected by sender/document ownership validation.
- Registration succeeds but snapshot submission or service persistence fails.
- A manifest-declared content script, like Google's example, may behave more reliably or offer a useful comparison with the current dynamic function injection.

**Retracted claim:** An earlier explanation asserted that targeting a stale `documentId` silently resolves to an empty array and made this the likely root cause. Research did not substantiate that behavior. Treat it as unknown, not as a diagnosis.

## Current diagnostic instrumentation

The owner manager now inspects `executeScript` results and logs changes in outcomes such as `started`, `refreshed`, `no_result`, `wrong_target`, `executed_without_marker`, and `failed`, plus native-context/identity/top-frame booleans. The injected function returns a small serializable marker. Worker logs show receipt of registration/snapshot messages, sender rejection reasons, registration result, and snapshot result/tool count. Tool contents are not logged.

This instrumentation was built locally, but the user has not yet reloaded the extension with this build and returned its output. Therefore the actual Chrome failure stage remains unknown.

## Round 1 — Diagnostic and scope decisions

1. **Question:** After reloading Rook from the current `observers/chrome` build and refreshing one PizzaMaker tab, what `webmcp.inject` and `webmcp.message` lines appear in the service-worker console?
   **Answer:**

2. **Question:** If those logs show injection succeeds but no runtime message follows, is a controlled alternative injection experiment (manifest content script or file injection) acceptable, provided it remains limited to the intended Rook extension behavior and doesn't install third-party extensions?
   **Answer:** Yes to researching and debugging Rook's own extension. Do not install WebMCP Bridge.

3. **Question:** Should this remain a diagnosis/fix task only, or should it also include updating durable PRODUCT/ARCHITECTURE docs if the investigation reveals a needed behavior or architecture change?
   **Answer:**

<At planning completion, append an agreement/readiness section covering scope, acceptance criteria, important decisions, tests and product QA, and both parties' agreement. Do not silently discard unresolved questions.>

## Execution agreement (2026-10-14)

The user authorized resolving this task directly without subagents, using the production Chrome extension and production Rook server. They also requested a setup file and scriptable checks where applicable. Routine documentation decisions are in scope. No third-party extension is needed.

Observed cause: tab 987324202 reports frozen=true; reconciliation stops awaiting its injection after tab 987324201. Registration messages arrive but cannot finish because they share the reconciliation queue. Direct PizzaMaker injection succeeds and reports native context, but the Rook controller is absent.

Implementation will run in an isolated worktree copied from HEAD with the existing task diagnostics carried forward. Main has unrelated user changes, so they will be preserved rather than committed to establish a clean base. There is no worker dispatch.

## Resolution

See [outcome.md](outcome.md) for the observed frozen-renderer queue stall, validated fix, local access permission and successful production call. All acceptance criteria were met.
