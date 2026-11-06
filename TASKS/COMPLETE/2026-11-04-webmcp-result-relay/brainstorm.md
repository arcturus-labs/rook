# WebMCP result relay — agreed scope

Directory: `TASKS/COMPLETE/2026-11-04-webmcp-result-relay/`
Official task: `TASKS/COMPLETE/2026-11-04-webmcp-result-relay/webmcp-result-relay.md`

## User-directed workflow

User explicitly requested skipping brainstorming and immediate implementation, then authorized committing existing repository changes and launching the worker. This record captures the already-agreed scope; no Q&A gate applies.

## Background and decision

Chrome on YouTube reports an unsafe cross-origin attempt to load `http://127.0.0.1:7665/rook/webmcp/result`. Current `webmcp-page.ts` executes a tool and directly fetches this endpoint from the isolated world. Registration and snapshots already relay through extension messages. Service result endpoint already has CORS; adding broad CORS is not the chosen fix and the precise browser restriction has not been proved.

Move result submission through extension background messaging. Keep native discovery/execution and SSE in the elected top-level document. Preserve existing endpoint contracts, ownership binding, credentials, generation guards, deadlines, and no-replay semantics. Background validates sender rather than trusting caller-provided identity. Failed results as well as successful results must be delivered. Do not log payloads/tokens or retry executed actions. Do not alter database behavior.

## Verification

Regression-test background forwarding and invalid/stale/foreign sender rejection, HTTP failures, success and tool-error results. Operate the built extension against an isolated running service on a nonproduction port/home with a real cross-origin native-WebMCP page; invoke through the local agent API and observe returned results and absence of the page-origin result fetch. Check tool errors and stale ownership where feasible. Existing browser QA affordances should be reused. If native browser/extension prerequisites are unavailable, report verification blocked rather than calling mocks product QA.
