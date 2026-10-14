# Findings: phantom WebMCP capabilities

## Root cause

One cause explains all three environments: **the service stores and lists an empty WebMCP bundle as a capability.**

- The chip in the side panel (`client/src/App.tsx`, `capabilities.filter(c => c.type === 'webmcp').length`) counts WebMCP *bundle records*, not tools. The WebMCP view lists `bundle.tools`. A bundle with `tools: []` shows `webmcp · 1` and "No tools".
- Service `Environments.syncWebMcpTools` (`PUT /rook/webmcp/tools`) accepts `tools: []` and persists/materializes it like any bundle (`webMcpHandler.upsert/render/detail` have no empty case; `renderWebMcpSkill` even writes "No tools were reported in this bundle."). `list`/`detail` then expose it through `MaterializedFiles.capability`.
- The observer legitimately sends empty snapshots: the page transport publishes `[]` when a page's native tools disappear (toolchange, `refresh()` from the discovery probe or from `webMcpPage` "no_tools", and the post-register recheck in `connect()`), so the service can clear tools it previously held. The service turned "clear" into "keep an empty bundle", which is what the chip shows.

## Evidence (read-only GET on production port 7665; no writes)

`/rook/environments/detail` for each environment (counts only, no page content):

| Environment | webmcp bundles | tools in bundle |
| --- | --- | --- |
| `web:docs.google.com/forms/d/…/edit` | 1 | **0** |
| `web:luma.com/penny-university` | 1 | **0** |
| `web:www.linkedin.com/feed/update/urn:li:activity:7515849846021414913` | 1 | **0** |
| `web:googlechromelabs.github.io/webmcp-tools/demos/pizza-maker` | 1 | 7 |
| `web:www.cloudflare.com` | 1 (+ llms.txt) | 2 |
| `web:luma.com/home`, `web:www.linkedin.com/notifications`, `web:example.com`, calendar | none | — |

So the three suspicious environments hold an empty bundle; the legitimate ones hold tools; the "correct" empty ones never had a bundle written. "Deeper pages" is incidental: the empty bundles come from pages where an observer transport ran (and registered/snapshotted) but the page held no native tools — e.g. the earlier pre-gate builds (before `6922779`) injected the transport on every observed page, and any page whose tools were absent or vanished produced the empty PUT.

## Is the discovery gate enough? No

`6922779` stops *new* transports on pages without native tools, but it does not cover this symptom:

1. Bundles written before the gate are already stored, and nothing clears them: clearing requires a live connection that sends an empty snapshot, which the gate now prevents (the discovery probe only calls `refresh()` when a transport already exists in that document).
2. The gate still lets an empty snapshot through (tools present at discovery, gone by the `connect()` recheck or on `toolchange`), and the service would again store an empty bundle.

So the service-side acceptance of an empty bundle as a capability is the single source; both new and stale data are fixed there.

## Fix plan

Regression tests first, then:

1. Service: an empty WebMCP bundle is never a capability. `ArtifactHandler` gets an optional `isEmpty(content)`; `webMcpHandler` implements it (`tools.length === 0`).
   - `MaterializedFiles.capability` returns nothing for an empty artifact, so `/rook/environments` and detail show no chip and no capability. This also hides already-saved empty bundles automatically without deleting or migrating data (non-destructive; no product decision required).
   - `webMcpHandler.render` returns `{ kind: 'none' }` for an empty bundle (nothing materialized) and `Environments.syncWebMcpTools` removes the previously materialized skill directory when the snapshot is empty, so a stale SKILL.md with the old tools is not left on disk.
2. Update the existing test that asserted an empty bundle stays listed.
3. Observer and client unchanged: the observer's empty snapshot is the correct "clear" signal, and the client chip is right once the service stops listing empty bundles.
