# Raw WebMCP bundle → generated skill

This is the pure transformation example. The backend now accepts and persists raw bundles, materializes generated skills, and exposes list/detail data; this fixture still needs no running service. Browser discovery and invocation remain unimplemented.

## Inspect

1. Read [raw.json](raw.json): **one** `webmcp` capability with two raw tool definitions, deliberately in reverse name order.
2. Read [generated/SKILL.md](generated/SKILL.md): YAML frontmatter, page/tool availability and error guidance, per-tool descriptions and exact HTTP request templates.
3. Read [find_items definition](generated/references/tool-1.json) and its [input schema](generated/references/tool-1.input-schema.json): required `query`, optional `limit`, intact local `$ref`/`$defs`, annotations and output schema. The second tool changes a visible status; this fixture describes it but does not execute it.

The golden output uses `environmentId: 'web:fixture.local/catalog'` and `serviceOrigin: 'http://127.0.0.1:17665'`. The port is a test value, not a default in the renderer. A valid future query would supply `args: {"query":"café","limit":3}`; the generated `{}` is explicitly a template, not fabricated schema-valid arguments.

Reproduce/compare from `service/` (Node >=24, after `npm ci`):

```sh
npx tsx --test tests/webmcp-renderer.test.ts
npx tsx -e 'import { readFileSync } from "node:fs"; import { renderWebMcpSkill } from "./services/artifact/webmcp.ts"; const bundle = JSON.parse(readFileSync("tests/fixtures/webmcp/raw.json", "utf8")); console.log(renderWebMcpSkill(bundle, { environmentId: "web:fixture.local/catalog", serviceOrigin: "http://127.0.0.1:17665" }).files["SKILL.md"]);'
```

No service/browser is needed. Tests compare every generated file byte-for-byte against the committed goldens. They also execute the emitted shell in `/bin/sh` with a stub `curl` that captures argv/stdin: **no HTTP request or tool execution**.

## Renderer boundary

`renderWebMcpSkill(bundle, context)` returns `{ files: Record<string, string> }`, compatible with the existing skill file-map validator. Inputs are validated, serializable JSON definitions: no callbacks, window handles, cycles or non-JSON values. The WebMCP artifact handler enforces runtime activation validation/limits before this renderer is called. Exact duplicate names are rejected here because they cannot identify distinct tools.

- `WebMcpBundle` has `type: 'webmcp'` and `tools`; it is one capability per owning environment/page. Persist this raw data, not the returned file map.
- Tool definitions retain their exact names, descriptions, input schemas and additional serializable descriptive fields. Missing and boolean input schemas are preserved; missing does not mean “no arguments.” No prompts/resources API is invented.
- Tools sort by exact JavaScript string comparison (UTF-16 code units), object keys sort recursively, and arrays retain order. No timestamps, locale ordering, I/O, global config, logging or external schema fetching.
- JSON references preserve whole definitions and standalone input schemas, including local references and remote reference strings. Remote references are not resolved.
- Generated relative paths use ASCII ordinals, never tool names, avoiding traversal, length, case and Unicode alias collisions. Additions/removals can renumber files: replace the **whole** generated tree during materialization, not individual files.
- The fixed `webmcp` skill name identifies the bundle. The materializer uses a reserved `.webmcp` directory distinct from ordinary skills named `webmcp`; this renderer itself does not allocate artifact roots.
- Names/descriptions are fenced JSON data; YAML is serialized, and HTTP examples use a quoted heredoc with JSON-escaped strings. Page text is never shell syntax. This is format isolation, not a claim to solve model prompt injection.
- The caller supplies the resolved loopback origin (`http://127.0.0.1:<port>`, optional trailing slash), not a URL path or remote host. IDs are not interpolated into paths or shell arguments.

## Internal invocation contract — not an existing API

Reserved for section 5 implementation: `POST /rook/webmcp/call-tool`, `Content-Type: application/json`, body `{ "environment_id": string, "tool_name": string, "args": object }`. The renderer exports `WEBMCP_CALL_TOOL_PATH` to avoid a later route/example mismatch. This slice registers **no endpoint**.

A successful protocol exchange returns HTTP 200 and a JSON result with explicit `isError: false` plus tool `content`, or `isError: true` plus descriptive error `content`. Additional structured result fields pass through. Page unavailable, unregistered tool, tool exception, navigation, timeout and disconnect are tool failures; malformed protocol requests remain HTTP validation errors. Exact result-content payload validation, browser result adaptation, request validation, transport security and limits remain section-5 work, not implemented guarantees.

Calls bind to the current owner document and never automatically replay. Timeout/disconnect does not imply rollback. Only successful tool execution refreshes environment presence; error results and connection heartbeats do not.

## Remaining integration / next feasibility checkpoint

Backend integration now validates/persists raw JSON only, supplies resolved configuration, implements modular POST-snapshot/PUT-merge handling, replaces generated trees with stale-file removal, and exposes the bundle through list/detail. SQLite v2 upgrades transactionally to v3 without resetting data. Client WebMCP rendering remains deferred.

Before transport plumbing, prove section 3 in isolated Chrome 155: actual document.modelContext API shape and document/frame ownership, native versus polyfilled tools, and page-held SSE to an isolated loopback service under cross-origin/local-network/mixed-content restrictions. Browser version alone is not proof. No browser feasibility or real Pi invocation is claimed by this example.
