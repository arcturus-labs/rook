# Brainstorm: Discover WebMCP tools before injecting the connection script

Official task: [webmcp-discovery-before-injection.md](webmcp-discovery-before-injection.md) Completed artifacts: `TASKS/COMPLETE/2026-10-14-webmcp-discovery-before-injection/` Execution plan: [todos.md](todos.md) Status: ready for implementation

## Initial user details

The user observes Chrome's local access permission dialog on ordinary websites after the previous WebMCP fix. They requested a new small task documenting the bug, reproduction and fix: never inject the WebMCP content script into pages that have no WebMCP details. They expect no major unanswered product questions.

## Code evidence

Owner reconciliation injects `webMcpPage` into every eligible elected document. That function unconditionally calls `connect()`, registers through the extension worker and opens page-side EventSource to loopback. Tool discovery happens in snapshot processing rather than serving as a prerequisite for injection/connection. API presence does not establish any registered tools.

## Decisions and implementation details

- Gate the full persistent connection/execution script on live native top-level tools, discovered in the same elected document.
- Use a short-lived discovery probe with no network access or persistent listener. A probe is technically injected JavaScript; no worker-only live tool enumeration API is available.
- Discover late tool registration through subsequent reconciliation/focused refresh, preserving the requirement to avoid persistent scripts on empty pages.
- Preserve the frozen-renderer fix and sender/document ownership checks. Revalidate before connecting to handle discovery races.
- Preserve empty-snapshot clearing when the final tool disappears and close the unnecessary connection.
- QA requires an empty page without an existing local access grant plus working PizzaMaker discovery/invocation in branded Chrome. Keep automated QA service homes/ports isolated; any production QA needs the user's existing authorization/context assessed at execution time.

## Outstanding questions

No substantial user decision is needed. The user explicitly authorized skipping further brainstorming and creating the required task-specific defaults before dispatch.

## Follow-up: discovery API and original transport rationale

The user confirmed the network-free probe approach and requested recording the actual API as a clue. The task card now includes a self-contained `document.modelContext.getTools()` check with native/polyfill and top-frame filtering.

The original `webmcp-1` brainstorm selected a page-lived content script holding SSE because MV3 workers can suspend and the service needed a live dispatch path into the owner document. The user approved SSE + POST in Round 1, question 3. Native WebMCP calls themselves require a document context; registration/snapshot validation already runs in the trusted worker. Moving all networking to the worker would be a separate transport design change, not required for the discovery-before-injection fix.

## Execution authorization

The user asked to begin implementation and dispatch this small, agreed task to a sub-agent. Further brainstorming/Q&A is explicitly waived. Notify-before-permission UI is captured separately in BACKLOG/external-observers.md and remains deferred. The worker owns the discovery/injection bug fix and its regression checks, not that UI.

This session uses the available Codex collaboration sub-agent tool with an explicitly provisioned worktree; Pi's session-specific adapter is not invoked. Unrelated edits are present in the main checkout, including audit task moves/deletions and backlog additions. Commit only this task's planning and requested backlog bullet, then provision from the committed main snapshot. Preserve unrelated working changes.
