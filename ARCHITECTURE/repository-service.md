# Repository service

Business component in [`service/services/repository/`](../service/services/repository/). Uses [persistence repositories](../service/repositories/) and shared [SQLite setup and migrations](../service/datastore/). Distinct from the lower-level repository layer that encapsulates database access.

## Responsibilities

- Store personal capabilities, reminders/memories, and metadata by environment.
- Compare incoming external capabilities with previously received and approved versions. Changed content does not inherit approval.
- Supply saved capabilities, reminders, metadata, and approval information during environment activation.
- Preserve ownership boundaries between personal editable content and publisher artifacts.
- Persist edits to writable personal skills exposed under `ROOK_HOME/skills/`.

## Data

- **Environment:** stable identity associating capabilities, reminders, and metadata.
- **Content:** environment association, kind, provenance, version, and editability.
- **Approval:** user decision associated with the reviewed external content/version.
- **Personal content:** capabilities, reminders, and metadata maintained independently of observer-supplied content.

## File access

Agents read exposed skill files and edit writable personal skills. Those edits must be reflected in durable storage and subsequent activations. Filesystem visibility does not confer approval, and read-only labeling is not a sandbox against a same-user shell-capable agent.
