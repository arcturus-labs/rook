# Repository service

Business component in `service/`. Uses persistence repositories and shared SQLite storage. Distinct from the lower-level repository layer that encapsulates database access.

## Responsibilities

- Retain historically active environments and associated content and metadata.
- Store personal capabilities, reminders/memories, and metadata by environment.
- Compare incoming external capabilities with previously received and approved versions. Changed content does not inherit approval.
- Supply saved content and approval information during environment activation.
- Preserve ownership boundaries between personal editable content and publisher artifacts.
- Persist edits to writable personal skills exposed under `var/`.

## Data

- **Environment:** stable identity and historical information.
- **Content:** environment association, kind, provenance, version, and editability.
- **Approval:** user decision associated with the reviewed external content/version.
- **Personal content:** capabilities, reminders, and metadata maintained independently of observer-supplied content.

## File access

Agents read exposed skill files and edit writable personal skills. Those edits must be reflected in durable storage and subsequent activations. Filesystem visibility does not confer approval, and read-only labeling is not a sandbox against a same-user shell-capable agent.
