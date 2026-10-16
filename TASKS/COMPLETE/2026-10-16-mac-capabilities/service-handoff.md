# Service capability contract — Mac capabilities

Scope: service handlers, validation, raw persistence/schema migration, deterministic AppleScript index rendering, activation/list/detail and tests only. No native discovery/client changes or real-product/agent QA. Assigned clean branch `mac-capabilities-service`, base `5f06306870b0b525a81ecc59b8940e08dfbfed6e`; predecessor findings/outcome and final shared Q5 read first. Node v26.4.0.

Implementation/evidence commit: **`112e68ee9b8c32adb26981b487c8f8b415f84fba`**. This follow-up only records that immutable implementation SHA; consume this branch tip to include the SHA annotation.

## Exact activation JSON for native owner

POST or PUT `/rook/environments/activate` (ordinary activation, no new endpoint):

```json
{
  "environment_id": "mac:com.example.Editor",
  "metadata": { "title": "Editor" },
  "capabilities": [
    { "type": "agents_md", "text": "# Publisher guidance\nAuthored text stays unchanged.\n" },
    {
      "type": "skill",
      "files": {
        "SKILL.md": "---\nname: publisher-help\ndescription: Publisher guidance\n---\nRead references/help.txt.\n",
        "references/help.txt": "Publisher supporting text.\n"
      }
    },
    {
      "type": "applescript",
      "application_name": "Editor",
      "sources": [
        {
          "path": "/Applications/Editor.app/Contents/Resources/Editor.sdef",
          "relative_path": "Contents/Resources/Editor.sdef",
          "component": "Editor.app",
          "suites": [
            { "name": "Standard Suite", "description": "Common classes and commands for all applications." },
            { "name": "Editor Suite" }
          ],
          "includes": ["file:///System/Library/ScriptingDefinitions/CocoaStandard.sdef"]
        },
        {
          "path": "/Applications/Editor.app/Contents/Apps/Helper.app/Contents/Resources/Helper.sdef",
          "relative_path": "Contents/Apps/Helper.app/Contents/Resources/Helper.sdef",
          "component": "Contents/Apps/Helper.app",
          "suites": [],
          "includes": []
        }
      ]
    }
  ]
}
```

`component` is the source-owning bundle's path relative to the observed root app, or the root app's basename. Native discovery must supply truthful grouping/ownership; service validates syntax, not filesystem truth. `relative_path` is relative to the observed bundle and must be an exact suffix of `path`. Supply directly declared suite names/descriptions and include href/reference strings only. Missing description is omitted (empty string also accepted); all other fields shown are required. Retain suite/include source order. No dictionary body/XML/commands/classes/counts/scripts/extra fields are accepted. Service never opens a source, resolves references, parses XML or executes anything. Nonexistent local reference paths are valid historical knowledge, not availability assertions. Types remain usable through the generic environment API; no new native-only ID restriction.

### Bounds and errors

- Entire HTTP JSON body remains **1 MiB**; over-limit HTTP body: **413**. Native transport must replace awareness's 4 KiB cap with bounded whole-request accounting compatible with this limit (JSON escaping/other artifacts count too).
- `agents_md`: exact well-formed Unicode text, ≤**256 KiB UTF-8**, no NUL. Empty text is a faithful empty file, not an omission.
- `applescript`: ≤**512 KiB serialized JSON UTF-8** including its `type`; ≤**100 sources**. `application_name`: nonblank ≤**1024 UTF-8 bytes**.
- Source `path`, `relative_path`, `component`: nonblank ≤**4096 UTF-8 bytes** each. `path` must be absolute POSIX, end in `.sdef` (case-insensitive), contain no backslashes/control characters, empty/dot/dot-dot components. Relative paths/component use existing `relativeFile`: no absolute paths, backslashes, colons, controls, empty/dot/dot-dot parts, trailing dot/space parts, or parts >255 UTF-8 bytes. `relative_path` must end in `.sdef` and exactly match the source path suffix. Duplicate exact absolute or relative source paths are rejected.
- ≤**256 suites per source**; nonblank suite `name` ≤**1024 bytes**, optional `description` ≤**16384 bytes**. ≤**64 include references per source**, each nonblank ≤**4096 bytes**. All source strings must be well-formed Unicode; C0 controls except tab/LF/CR and DEL rejected; paths additionally reject tab/LF/CR.
- Unknown fields, malformed structures, duplicate same-type capabilities, byte/count/path bounds and generated-path collisions: **400**, existing `INVALID_INPUT` envelope, no supplied artifacts committed or presence bookkeeping changed. Whole-body parsing retains existing generic errors. Materialization filesystem errors: **500**, generic `INTERNAL_ERROR` envelope. Error text/logs never echo input content.
- Existing destination-path limit (<1024 bytes, including temporary tree paths) and symlink checks apply. Source paths are references, not materialization destinations or filesystem permission grants.

## Persistence and replacement

Existing artifacts table and `(environment_id,type,name,personal)` keys; no parallel store. Fixed names: `agents.md`, `applescript`. SQLite stores guidance text and the complete raw `{type,application_name,sources}` bundle only, never generated Markdown. Schema **v4**: transactional v2/v3→v4 table rebuild widens the type CHECK, preserving exact rows/lifecycle/provenance/PK/FK/JSON checks; no reset. Existing v4 opens without rebuilding; v1/unknown versions still reject. Older binaries do not understand schema v4.

POST and PUT both replace each supplied new ordinary artifact completely; neither merges suites/sources. Omission, `capabilities: []`, or missing capabilities retains saved artifacts. Explicit `sources: []` replaces the raw bundle with an empty index: hidden in list/detail, removes the old generated tree; it is not a live/scriptable/authorized capability. Do not send empty as a substitute for an unavailable discovery result unless intending ordinary replacement. An absent dictionary during a later read does not implicitly delete saved data. Personal rows stay separate and cannot be overwritten through activation.

AppleScript generated path collides with a publisher skill named `applescript`: activation rejects the entire request **before persistence**, including collisions with retained saved artifacts and empty AppleScript snapshots. Native owner must avoid sending this conflict (preserve publisher content rather than overwrite it) and continue base presence/independent artifacts. Public and personal paths do not collide. No global reservation changes the existing skill grammar; an authored `applescript` skill alone remains valid. Existing WebMCP naming policy is unchanged.

Per-artifact filesystem replacement retains existing guarantees, not cross-database/filesystem atomicity: materialization failure can retain newly saved raw data for retry while leaving last-good files and activation bookkeeping unchanged. No new presence is advertised after failed inactive activation; prior active presence remains. Restart starts inactive; saved detail/files remain. Reads do not refresh presence or rewrite files. An omitted-artifact activation regenerates from saved definitions.

## Exact API shapes for client owner

Paths below are placeholders for API-returned absolute paths. `<encoded-id>` uses existing reversible `encodeId`, not a slug. Personal rows add `/personal/` before artifact name; response provenance conventions otherwise unchanged (no new `personal` capability field).

List `GET /rook/environments`:

```json
{
  "mac:com.example.Editor": [
    { "type": "agents_md", "name": "agents.md", "path": "<home>/capabilities/<encoded-id>/agents.md" },
    { "type": "applescript", "name": "applescript", "path": "<home>/capabilities/<encoded-id>/applescript", "header": "name: applescript\ndescription: \"Use when inspecting or automating Editor (mac:com.example.Editor) through its published AppleScript dictionaries. Read the linked SDEF files for exact terminology, parameters, and return types.\"\n" }
  ]
}
```

Detail `GET /rook/environments/detail?environment_id=mac%3Acom.example.Editor` returns existing `{environment_id,capabilities,reminders,metadata}`. New capability members:

```json
[
  { "type": "agents_md", "name": "agents.md", "path": "<home>/capabilities/<encoded-id>/agents.md", "text": "# Publisher guidance\nAuthored text stays unchanged.\n" },
  {
    "type": "applescript", "name": "applescript", "path": "<home>/capabilities/<encoded-id>/applescript",
    "application_name": "Editor",
    "sources": [
      { "path": "/Applications/Editor.app/Contents/Resources/Editor.sdef", "relative_path": "Contents/Resources/Editor.sdef", "component": "Editor.app", "suites": [{ "name": "Editor Suite" }], "includes": [] }
    ]
  }
]
```

Detail exposes raw facts, **not** `files`, generated text or `header`, matching the existing WebMCP raw-detail seam. List exposes generated YAML header, not raw facts. Client should keep distinct type labels; authored `skill` and `llms_txt` shapes remain unchanged. Header/frontmatter is display data, never authority. Guidance is plaintext, not HTML. The examples illustrate each response shape (detail source facts above intentionally use a shorter example than the activation).

## Renderer/materialization

- Publisher guidance is byte-faithful UTF-8 at the returned `agents.md` file path, including CRLF/trailing newlines. Authored skills unchanged.
- AppleScript returns a **directory** path containing **only `SKILL.md`**, name frontmatter `applescript`. No copied dictionaries, references tree, scripts, recipes or command/class enumeration/counts.
- Render is deterministic: copy/sort sources by exact absolute-path JS string comparison, retain each source's suite/include order; no locale/time/port/IO dependency. Application and environment identities, source-relative headings, explicit component attribution, JSON-encoded absolute pointers, declared suites/published descriptions and unresolved include references are retained. Zero directly declared suites is explicit, not invented.
- Display metadata collapses whitespace and escapes HTML/Markdown structural characters; source facts remain exact in SQLite/detail. Source pointers are JSON strings in fenced blocks, with backticks/angle brackets Unicode-escaped, so malicious filenames cannot close the fence. Frontmatter description uses JSON/YAML quoting of escaped display text.
- Boundary text explicitly says untrusted references are not path-access/execution authority, saved definitions do not prove running/scriptable/authorized, paths may change/disappear, Automation belongs to executing host. Agent opens original files using its own tools/permissions.
- Existing root 0300, descendant directory 0700/file 0600, temporary tree replacement/cleanup and symlink safeguards remain. No installed app writes.

## Validation and red/green evidence

Commands from assigned worktree, all service commands run in `service/`:

1. `node -v`: v26.4.0. `npm ci`: passed (`/tmp/mac-cap-service-ci.log`).
2. **Before implementation:** `npx tsx --test tests/mac-capabilities.test.ts tests/webmcp-migration.test.ts`: exit 1, **3/12 passed, 9 failed** (`/tmp/mac-cap-service-red.log`); unsupported native types and schema migration assertions establish red.
3. Same targeted command: **12/12 passed** after implementation (`/tmp/mac-cap-service-green2.log`). Intermediate escaping test exposed unescaped header display text, fixed before this green.
4. Added follow-up boundary/collision/path regressions. First full `npm test`: **68/69**, one pre-existing schema assertion expected 3; updated for v4. Final direct path-limit fixture initially hit SQLite's path-length startup limit; corrected the test to exercise `MaterializedFiles.validate` directly (no production change or falsely claimed integration pass).
5. Final `npm test`: **70/70 passed**, no skips/failures (`/tmp/mac-cap-service-test-final.log`). `npm run typecheck`: passed (`/tmp/mac-cap-service-typecheck-final.log`). `npm run build`: passed (`/tmp/mac-cap-service-build.log`).
6. `git diff --check`: passed. Existing skill/llms_txt/WebMCP, migration, privacy, script lifecycle and isolation regressions included in full suite. New native tests plus one new v3 migration test account for 11 additional tests over base 59.

Tests cover validation/activation/replacement/omissions, public-personal identities, raw SQLite, list/detail/restart inactive behavior, deterministic grouping/nesting/includes/absent descriptions, no dictionary copies or recipes, aggregate/field/HTTP/destination bounds, malformed Unicode, pointer escaping, collisions both directions and empty index, symlink guidance/generated tree failures/retry, no leaked content in logs. Shared materializer tests retain atomic promotion/last-good bookkeeping guarantees.

## Owned-box audit and remaining gates

Checked section 3 and service-owned section 2 raw/render/include substeps with source/test evidence; preparation read/cwd/scope gates checked. Left native scanner/discovery, client, mixed full-stack QA, real Finder/Notes/fresh-agent execution, durable docs/reconciliation/review/merge/archive unchecked. No datastore parallelism, execution adapter, WebMCP gateway/transport, action callback, approval or deactivation changes. No production home/7665, app writes, main-checkout edits, nested agents/worktrees, push/publication or merge.

Native/client consumers must use this committed contract. Parent owns independent review, integration and actual product/agent QA. Remaining risks: historical pointer availability/untrusted metadata, host Automation permissions and app ownership are not verified by service; same-user filesystem races are not a sandbox; materialization is not cross-store atomic; publisher `applescript` name conflict requires native isolation; schema v4 requires updated binaries. No claim of real Mac discovery, client presentation or execution acceptance from these service tests.

## Client route fallback

Service serves `index.html` (SPA document, not a static file) for direct links/reloads of exactly `/rook/client/environments/<id>/agents.md` and `/rook/client/environments/<id>/applescript`, with optional trailing `/` and query, in addition to existing `skills/<name>`, `webmcp`, `llms.txt`, `reminders/<id>`, `metadata`. Any other suffix (`agents_md`, `applescript-extra`, `agents.md/extra`, `applescript/SKILL.md`), asset misses and API paths remain JSON `NOT_FOUND` 404. No catchall.
