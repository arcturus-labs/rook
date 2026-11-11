# Artifact service

Business component in [`service/services/artifact/`](../service/services/artifact/). Owns the artifacts attached to an environment: capabilities, reminders, and metadata. Uses [persistence repositories](../service/repositories/) and shared [SQLite setup and migrations](../service/datastore/).

**Boundary:** durable storage, version comparison, approval records, and personal-content write-back live here. Active presence and activation/expiry semantics live in the [environment service](environment-service.md). Ambiguous cases get a matching note in both docs.

## Responsibilities

- Store artifacts by environment.
- Compare incoming public capabilities with previously received and approved versions. Changed content does not inherit approval.
- Supply saved artifacts and approval information during environment activation.
- Preserve ownership boundaries between personal editable artifacts and public ones.
- Persist edits to writable personal skills exposed under `ROOK_HOME/capabilities/`.

## Data

- `environments`: `environment_id` primary key plus `last_activated_at` (latest successful activation time, NULL until the first activation, indexed because presence is a query over it) and `activation_session_count` (incremented when the previous timestamp is NULL or older than the activation TTL); environments can exist without artifacts.
- `artifacts`: `environment_id`, `type`, `name`, `personal`, `content_json`; primary key `(environment_id, type, name, personal)`.
- Artifact types: `skill`, `llms_txt`, `agents_md`, `applescript`, `webmcp`, `reminder`, `metadata`. Ordinary skills contain file maps; WebMCP contains only its raw `{type, tools}` bundle, never generated skill text. Other types contain their text or structured metadata.
- `personal` identifies user-owned/editable artifacts. Observer upserts write public rows without replacing personal artifacts.
- Skill names come from frontmatter; llms.txt, WebMCP and observer reminders/metadata use fixed names. WebMCP is one capability per environment/provenance, not one per tool.
- Type-specific handlers share parse, upsert and render operations; capability handlers also supply raw detail fields. Ordinary upserts replace content, while WebMCP PUT upserts merge exact tool names. Repository transactions own identity lookup/write and invoke the handler under the write lock; SQLite mechanics do not leak into handlers.
- Schema v3 adds WebMCP and v4 adds `agents_md`/`applescript` through the narrow, transactional upgrades described in [environment service](environment-service.md#behavior); AppleScript stores raw facts only and is rendered like WebMCP; v1/unknown versions are still rejected without automatic reset.

## Artifact stores

Stores are plain filesystem directories listed in `ARTIFACT_STORES` ([configuration](environment-service.md#configuration)); nothing is imported into SQLite, and files stay the source of truth. Code: `services/artifact/stores.ts` (reader) and `services/artifact/matching.ts` (matcher). Each store has an `index.json`:

```json
{"name": "demo-artifact-store", "artifacts": [
  {"name": "chimera-vocal-synth", "type": "webmcp",
   "match": ["web:chimera-vocal-synth.vercel.app", "web:chimera-vocal-synth.vercel.app/**"],
   "path": "chimera-vocal-synth"}]}
```

There is no version field. On every activation the service reads each store's index and the files of every entry matching the activated identity, so editing a package takes effect on the next page load. The `type` decides what `path` must contain; a `webmcp` entry is an injectable package whose `tools.js` is the body of an async function over `signal` (see [injector](external-observers.md#injectable-webmcp-packages)). Scripts are limited to 256 KiB, must be well-formed UTF-8 and are hashed with SHA-256.

A store directory that does not exist is skipped silently. An unreadable or malformed index, or an invalid entry (bad shape, unsafe path or pattern, unknown type, missing or oversized script), logs one warning (`artifact_store.read`, with store and entry names only; never script text or paths) and everything else keeps working.

**Matching** is `.gitignore`-style over the whole normalized environment id and always anchored to it: `*` and `?` match within one slash-separated segment; `**` as a whole segment matches zero or more segments (`a/**/b` matches `a/b`); a trailing `/**` matches everything under a path but not the path itself, so "the site and everything under it" is two patterns, as above. Matching is case-sensitive with no negation. Other matcher kinds can be added later without changing this string format.

## Future approvals and authoring

Approval decisions attach to reviewed artifact versions. Agents author personal capabilities and reminders through files on the user's behalf; no authoring UI form.

## File access

Agents read exposed skill files and edit writable personal skills. Those edits must be reflected in durable storage and subsequent activations. Filesystem visibility does not confer approval, and read-only labeling is not a sandbox against a same-user shell-capable agent.
