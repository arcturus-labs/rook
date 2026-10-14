# WebMCP backend checkpoint evidence

Backend integration only; client, browser discovery, ownership and invocation are not implemented here. Section-1 commit `fab96a3` is unchanged. Independent review remains pending before integration.

## Automated validation

Node `v26.4.0`. From `service/`:

```sh
npm ci
npx tsx --test tests/webmcp-artifacts.test.ts tests/webmcp-migration.test.ts tests/webmcp-renderer.test.ts
npm run typecheck
npm run build
npm test
```

Results: 23 focused tests passed; all 45 service tests passed; typecheck/build passed. Initial backend/migration TDD run had nine expected failures and one pass before implementation. New coverage includes:

- Raw-only storage, generated skill references and configured origin; ordinary `webmcp` skill collision avoidance.
- Exact-identity ordinary replacements, POST snapshots, PUT exact-name/full-definition merges, omission and empty-bundle semantics.
- Personal skills, WebMCP, llms.txt, reminder and metadata preservation; restart retention without restored presence.
- Invalid JSON/definitions/schemas, duplicate tools/bundles, name/count/byte/depth limits, post-merge limits, whole-transaction rollback and concurrent PUTs.
- Missing/boolean schemas, explicit draft-07/2019-09/2020-12 and remote-reference preservation without fetches.
- Symlink rejection, failed tree promotion with old-tree restoration, stale-file cleanup, active/inactive failure bookkeeping and privacy-safe logging.
- Populated v2 migration: exact rows and lifecycle counters preserved, constraints still enforced, WebMCP writes succeed. DDL and copy-stage failures roll back schema/version/data; v1/unknown rejection does not reset data.

Supervisor approved the narrow v2→v3 migration before implementation. This does not introduce general migration support or a v2 reset requirement.

## Real HTTP smoke check (not app.inject)

Built `dist/app.js` was launched on an ephemeral loopback listener with an isolated retained home; requests used Node's real HTTP `fetch`. No browser or actual tool call was involved.

- Home: `.rook-demo/webmcp-backend-Fx0cnQ` in the assigned worktree.
- Origin during the run: `http://127.0.0.1:51028` (not production port 7665).
- Evidence: `<home>/backend-evidence.json`.
- Generated skill: `<home>/capabilities/web%3Afixture%2Elocal%2Fcatalog/.webmcp/SKILL.md`.
- Ordinary skill: `<home>/capabilities/web%3Afixture%2Elocal%2Fcatalog/webmcp/SKILL.md`.
- Raw SQLite row: `<home>/rook.sqlite`, artifact type `webmcp`, environment `web:fixture.local/catalog`.
- All listeners owned by the smoke check were closed. The retained generated skill is inspectable, but its future invocation endpoint is not implemented.

Observed sequence:

1. POST the committed raw fixture plus an ordinary skill named `webmcp`: **204**. Distinct paths; generated skill contains the actual configured origin; detail tools equal the raw fixture.
2. PUT a new `find_items` definition containing only name/description: **204**. Both tools retained; the old inputSchema is removed rather than partially merged.
3. POST a one-tool snapshot: **204**. Second tool's reference files disappear.
4. POST an empty bundle: **204**. Only SKILL.md remains; references directory disappears.
5. Restart the service against the same home: active list `{}`; saved detail retains the empty bundle.
6. POST the original raw fixture again: **204**. SQLite `content_json` deep-equals the original raw bundle; generated SKILL.md/reference contents do not appear in storage. `PRAGMA user_version` returns **3**.

The final retained row contains tools `set_status` and `find_items`. For portable inspection, start with [the committed raw/golden example](../../../service/tests/fixtures/webmcp/README.md); the ignored runtime home is local evidence, not a prerequisite for the tests.

## Boundaries / next work

- SQLite and all filesystem artifacts are not one transaction. A failed materialization retains raw data for retry without refreshing lifecycle bookkeeping, as before. Tree promotion rollback protects the last complete generated tree; this is not a claim of crash-atomic multi-artifact replacement.
- Files regenerate on activation, not detail reads. After changing service port, previously generated files retain their prior origin until activation regenerates them.
- Client UI adaptation is still required for the new capability type. Do not claim end-to-end UI compatibility yet.
- Prove real Chrome 155 document.modelContext API shape, document/frame ownership, native-versus-polyfilled support and page-held SSE under local-network/cross-origin/mixed-content restrictions before transport implementation. No fallback bridge or Playwright execution path is authorized.
