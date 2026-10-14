# Outcome: phantom WebMCP capabilities

## Root cause
The service stored and listed an empty WebMCP bundle (`tools: []`) as a capability. The side-panel chip counts bundle records, the WebMCP view lists tools, so an empty bundle reads `webmcp · 1` with "No tools". The observer's empty snapshot (the signal that clears tools) and earlier pre-gate builds produced these bundles; the discovery gate (`6922779`) cannot clear them. Production GETs showed the three suspicious environments each hold 1 bundle with 0 tools. Details: [findings.md](./findings.md).

## Fix
`ArtifactHandler.isEmpty` (implemented for WebMCP): the service no longer lists an empty bundle in `/rook/environments` or detail, and materialization removes the skill directory instead of writing a "No tools" skill. Tests: `service/tests/webmcp-artifacts.test.ts` (new empty-bundle test, updated public-POST test) and `observers/chrome/tests/webmcp-transport.test.ts` (dynamic removal now makes the capability disappear). `PRODUCT/environments.md` clarified. Observer and client are unchanged.

## Already-saved phantom capabilities
Hidden automatically as soon as the updated service runs; the rows are neither deleted nor migrated, and a real snapshot later replaces them. Restart the service (no extension reload is required for this fix).

## Verify in the real panel
Restart the Rook service on the new build, open the side panel: the Google Form, luma.com/penny-university and LinkedIn post environments show "No capabilities"; pizza-maker (7 tools) and cloudflare keep `webmcp`. Optionally reload the extension and revisit a page to confirm no chip reappears.

## Checks
service npm test (54 pass), typecheck, build; observers/chrome npm test (35 pass), typecheck, build (no tracked generated output changed); client typecheck (untouched).
