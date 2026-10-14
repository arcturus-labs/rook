# Raw WebMCP bundle → generated skill

This is the pure transformation example. The backend now accepts and persists raw bundles, materializes generated skills, and exposes list/detail data; this fixture still needs no running service. Browser discovery and invocation are implemented separately; the renderer itself performs no network I/O.

## Inspect

1. Read [raw.json](raw.json): **one** `webmcp` capability with two raw tool definitions, deliberately in reverse name order.
2. Read [generated/SKILL.md](generated/SKILL.md): the only generated file — YAML frontmatter, page/tool availability and mapped HTTP-status error guidance, per-tool complete inline definitions with exact HTTP request templates (fields in `environment_id`, `tool_name`, `args` order). Tool sections are named after the tool (e.g. ``### `find_items` ``), never `Tool 1`/`Tool 2`.

The golden output uses `environmentId: 'web:fixture.local/catalog'` and `serviceOrigin: 'http://127.0.0.1:17665'`. The port is a test value, not a default in the renderer. A valid query would supply `"args": {"query":"café","limit":3}` after `"environment_id"` and `"tool_name"`; the generated `{}` is explicitly a template, not fabricated schema-valid arguments.

Reproduce/compare from `service/` (Node >=24, after `npm ci`):

```sh
npx tsx --test tests/webmcp-renderer.test.ts
npx tsx -e 'import { readFileSync } from "node:fs"; import { renderWebMcpSkill } from "./services/artifact/webmcp.ts"; const bundle = JSON.parse(readFileSync("tests/fixtures/webmcp/raw.json", "utf8")); console.log(renderWebMcpSkill(bundle, { environmentId: "web:fixture.local/catalog", serviceOrigin: "http://127.0.0.1:17665" }).files["SKILL.md"]);'
```

No service/browser is needed. Tests compare every generated file byte-for-byte against the committed goldens. They also execute the emitted shell in `/bin/sh` with a stub `curl` that captures argv/stdin: **no HTTP request or tool execution**.

## Renderer boundary

`renderWebMcpSkill(bundle, context)` returns `{ files: Record<string, string> }`, compatible with the existing skill file-map validator. Inputs are validated, serializable JSON definitions: no callbacks, window handles, cycles or non-JSON values. The WebMCP artifact handler enforces runtime activation validation/limits before this renderer is called. Exact duplicate names are rejected here because they cannot identify distinct tools.

- `WebMcpBundle` has `type: 'webmcp'` and `tools`; it is one capability per owning environment/page. Persist this raw data, not the returned file map.
- Tool definitions retain their exact names, descriptions, input schemas and additional serializable descriptive fields. Missing and boolean input schemas are preserved; missing does not mean “no arguments.” No prompts/resources API is invented. Sections are titled by exact tool name, never an ordinal.
- Tools sort by exact JavaScript string comparison (UTF-16 code units), object keys sort recursively, and arrays retain order. No timestamps, locale ordering, I/O, global config, logging or external schema fetching. The emitted request bodies keep `environment_id`, `tool_name`, `args` field order.
- The generated tree holds exactly one file: `SKILL.md`, carrying every complete definition and standalone input schema (including local references and remote reference strings). Remote references are not resolved.
- The fixed `webmcp` skill name identifies the bundle. The materializer uses the `webmcp` skill directory; the previously reserved `.webmcp` segment is gone and the accepted small collision chance with an ordinary skill named `webmcp` stands.
- Names/descriptions are fenced JSON data; YAML is serialized, and HTTP examples use a quoted heredoc with JSON-escaped strings. Page text is never shell syntax. This is format isolation, not a claim to solve model prompt injection.
- The caller supplies the resolved loopback origin (`http://127.0.0.1:<port>`, optional trailing slash), not a URL path or remote host. IDs are not interpolated into paths or shell arguments.

## Invocation contract

Implemented service endpoint: `POST /rook/webmcp/call-tool`, `Content-Type: application/json`, body `{ "environment_id": string, "tool_name": string, "args": object }` (this field order). The renderer exports `WEBMCP_CALL_TOOL_PATH` to keep routes and examples aligned.

HTTP 200 with `"isError": false` means the tool ran. Rook-originated failures use HTTP statuses (`page_unavailable` 503, `tool_unavailable` 404, `timeout` 504, `busy` 429, `navigation`/`disconnect` 409/503; malformed protocol requests 400). A tool that actually ran and returned an error is page-originated (500, or the site's own error code when recognized). Tool-result shapes are rough WebMCP conventions, not a contract: `content` text plus optional `structuredContent` are common, but an unrecognized shape is still a successful execution. Native browser strings are best-effort JSON-decoded. The token-authenticated transport rejects stale/duplicate results and bounds pending calls.

Calls bind to the current owner document and never automatically replay. Timeout/disconnect does not imply rollback. Only successful tool execution refreshes environment presence; error results and connection heartbeats do not.

## Integration boundaries

Backend integration now validates/persists raw JSON only, supplies resolved configuration, implements modular POST-snapshot/PUT-merge handling, replaces generated trees with stale-file removal, and exposes the bundle through list/detail. SQLite v2 upgrades transactionally to v3 without resetting data. The client renders WebMCP bundles as capability views.

Native discovery requires `--enable-features=WebMCP` or an applicable origin trial. The isolated-world observer filters top-level tools and owns a page-held SSE channel. The pure golden example is not itself browser/Pi QA; see the development fixture instructions for that workflow.
