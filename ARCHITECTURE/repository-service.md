# Repository service

Business component in [`service/services/repository/`](../service/services/repository/). Uses [persistence repositories](../service/repositories/) and shared [SQLite setup and migrations](../service/datastore/). Distinct from the lower-level repository layer that encapsulates database access. Planned rename to artifact service, where artifact covers capabilities, reminders, and metadata.

**Boundary:** durable storage, version comparison, approval records, and personal-content write-back live here. Active presence and activation/deactivation semantics live in the [environment service](environment-service.md). Ambiguous cases get a matching note in both docs.

## Responsibilities

- Store personal capabilities, reminders/memories, and metadata by environment.
- Compare incoming external capabilities with previously received and approved versions. Changed content does not inherit approval.
- Supply saved capabilities, reminders, metadata, and approval information during environment activation.
- Preserve ownership boundaries between personal editable content and publisher artifacts.
- Persist edits to writable personal skills exposed under `ROOK_HOME/capabilities/`.

## Data

- `environments`: `environment_id` primary key; environments can exist without artifacts.
- `artifacts`: `environment_id`, `type`, `name`, `personal`, `content_json`; primary key `(environment_id, type, name, personal)`.
- Artifact types: `skill`, `llms_txt`, `reminder`, `metadata`. Skills contain file maps; other types contain their text or structured metadata.
- `personal` identifies user-owned/editable artifacts. Observer upserts write nonpersonal rows without replacing personal artifacts.
- Skill names come from frontmatter; llms.txt and observer reminders/metadata use fixed names.

## Future approvals and authoring

Approval decisions attach to reviewed content versions. Agents author personal capabilities and reminders through files on the user's behalf; no authoring UI form.

## File access

Agents read exposed skill files and edit writable personal skills. Those edits must be reflected in durable storage and subsequent activations. Filesystem visibility does not confer approval, and read-only labeling is not a sandbox against a same-user shell-capable agent.
