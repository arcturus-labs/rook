# Brainstorm: Validate WebMCP tool output

Official task: [webmcp-output-validation](../../KANBAN/webmcp-output-validation.md)
Planning directory: `TASKS/PLANNING/webmcp-output-validation/`
Execution plan: [todos.md](./todos.md)
Status: planning

## Summary & context

Chrome's [WebMCP updates](https://developer.chrome.com/docs/ai/webmcp/updates) recommend that agent harnesses validate results against declared `outputSchema` and return a clear validation error rather than malformed data. Rook transports the schema and checks its structure, but intentionally does not compile site schemas or validate results. The user asks what should happen when validation fails.

## Open ideas & questions

- Recommendation: fail the tool call with a recognizable validation error rather than returning the mismatched payload as successful or merely notifying; avoid exposing raw output/schema in diagnostics. Explain that the tool did execute and might have changed state; never automatically retry. Decide whether a bounded, safe mismatch summary should be returned to the agent.
- Determine how WebMCP serializes return values and which JSON value is validated; check current spec and actual native/polyfill behavior.
- Decide where validation runs and how to bound compilation, execution time, memory, regex complexity, recursion and reference resolution for untrusted schemas. Remote reference fetching must not be introduced. Decide what happens when a valid schema cannot be safely evaluated; never misrepresent it as successfully validated.
- Determine error classification for invalid JSON, schema mismatch, unsupported dialect/keywords, and resource exhaustion, and whether and how to expose them in the client and logs without leaking page data.
- Absence of `outputSchema` should preserve current behavior. Consider compatibility and schema dialects already accepted by the gateway.

## Decisions

The user requested starting this work and asked for a recommendation; the failure behavior remains to be agreed.

## Default / reversible calls

Do not automatically retry failed validations: execution may have had side effects.

## Agreement & readiness

Pending discussion of the result/error contract and safe handling of untrusted schemas. Plan independent product QA with an isolated service and real browser tool covering valid output, mismatch and absent schema; confirm the error is visible to the calling agent and no raw content leaks to logs. Record observable results.
