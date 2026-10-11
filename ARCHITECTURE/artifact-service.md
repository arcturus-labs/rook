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

- `environments`: `environment_id` primary key plus `last_activation_requested_at` (latest successful activation-request time, NULL until first activation) and `activation_session_count` (incremented only when an activation finds the ID absent from the in-memory active set); environments can exist without artifacts.
- `artifacts`: `environment_id`, `type`, `name`, `personal`, `content_json`; primary key `(environment_id, type, name, personal)`.
- Artifact types: `skill`, `llms_txt`, `reminder`, `metadata`. Skills contain file maps; other types contain their text or structured metadata.
- `personal` identifies user-owned/editable artifacts. Observer upserts write public rows without replacing personal artifacts.
- Skill names come from frontmatter; llms.txt and observer reminders/metadata use fixed names.

## Future approvals and authoring

Approval decisions attach to reviewed artifact versions. Agents author personal capabilities and reminders through files on the user's behalf; no authoring UI form.

## File access

Agents read exposed skill files and edit writable personal skills. Those edits must be reflected in durable storage and subsequent activations. Filesystem visibility does not confer approval, and read-only labeling is not a sandbox against a same-user shell-capable agent.
