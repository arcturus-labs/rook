# Artifact service

[`SavedArtifacts`](../service/services/artifact/index.ts) wraps the [`ArtifactRepository`](../service/repositories/artifacts.ts). Type-specific [handlers](../service/services/artifact/handlers/) parse, upsert, render, and expose detail fields. The [environment service](environment-service.md) coordinates activation and file materialization.

## Persistence

[`service/datastore/sqlite.ts`](../service/datastore/sqlite.ts) opens schema v5 with WAL, foreign keys, and a busy timeout. New databases are initialized; incompatible schema versions fail startup with reset instructions. There is no migration engine.

- `environments`: `environment_id` primary key, nullable `last_activated_at`, `activation_session_count`; activity timestamp is indexed.
- `artifacts`: `(environment_id, type, name, personal)` primary key plus `content_json`.
- Persisted activation types: `skill`, `llms_txt`, `agents_md`, `applescript`, `reminder`, `metadata`. The schema/type union admits `webmcp`, but runtime WebMCP content belongs exclusively to the live gateway.
- Public upserts replace matching content in a SQLite transaction, retaining omitted artifacts and personal rows. POST/PUT currently have the same effect for accepted static types.
- Skills store text file maps; text artifacts store text; metadata stores an object. AppleScript stores source paths/suite facts, not dictionary copies.

No artifact version history, approval records, content-comparison policy, editing endpoint, or write-back from generated personal files is implemented. The `personal` flag separates storage namespaces; activation writes only public artifacts.

## Materialization

[`MaterializedFiles`](../service/services/environment/files.ts) writes capabilities/reminders to known paths under `ROOK_HOME`, using reversible environment-ID encoding and a `personal/` subdirectory for personal rows. Skills are replaced as whole trees; text uses temporary-file rename. Symlink/path checks constrain writes. Metadata has no file.

Capability/reminder roots use mode `0300` (no enumeration), directories beneath use `0700`, files `0600`. This is an accident barrier, not a same-user sandbox. Files are generated projections, not the durable source of truth. SQLite and filesystem writes are not one atomic transaction.

## Injection stores

[`stores.ts`](../service/services/artifact/stores.ts) reads directories configured by `ARTIFACT_STORES`; store content is not imported into SQLite. Each has an `index.json`:

```json
{"name":"demo-artifact-store","artifacts":[
  {"name":"chimera-vocal-synth","type":"webmcp",
   "match":["web:chimera-vocal-synth.vercel.app","web:chimera-vocal-synth.vercel.app/**"],
   "path":"chimera-vocal-synth"}
]}
```

A `webmcp` entry supplies `<path>/tools.js`, an async function body over `signal`, at most 256 KiB. Matching packages return as `{name, store, type, hash, script}` on activation; SHA-256 identifies the script content. Stores are read on each activation. Missing indexes are skipped; malformed indexes/entries/scripts log content-free warnings without blocking other entries.

[`matching.ts`](../service/services/artifact/matching.ts) anchors case-sensitive gitignore-style globs to the whole environment ID: `*`/`?` stay within a segment; whole-segment `**` spans levels. A trailing `/**` matches descendants, not the parent itself. No negation. Only local stores and `webmcp` packages are supported.
