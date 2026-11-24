# Vocabulary

## Environments

- **Environment:** a context the user works in. Implemented observers cover web pages and Mac applications.
- **Environment-aware:** an agent can discover recently active contexts and their saved details.
- **Environment-capable:** an agent can read a context's guidance and use its exposed capabilities.
- **Identity:** observer-independent identifier. Web: `web:<host>/<path>`, without scheme, query, fragment, or trailing slash. Mac: `mac:<bundleIdentifier>`, preserving case.
- **Hierarchy:** distinct web identities at the origin and each path level. The focused leaf activates even without artifacts; ancestors activate only when discovery finds artifacts there.
- **Activation / activity window:** successful activation records a timestamp. Recent timestamps determine presence (30 minutes by default); leaving a surface sends no deactivation. Saved details remain available outside the window.

## Artifacts

- **Artifact:** a capability, reminder, or metadata attached to an environment.
- **Capability:** agent-usable content: skill, `llms.txt`, `agents.md`, AppleScript dictionary index, or live WebMCP tool bundle.
- **Reminder:** environment-specific notes or instructions.
- **Metadata:** descriptive facts, such as URL, title, or icon.
- **Public / personal:** storage namespaces distinguished by the `personal` flag. Activation writes public artifacts without replacing personal rows. There is no personal-artifact editing API or file write-back.
- **Materialization:** generated agent-readable files under `ROOK_HOME/capabilities` and `ROOK_HOME/reminders`. Static files project saved data; WebMCP files project a live catalog. Reading files does not refresh presence.
- **Artifact store:** local directory whose `index.json` binds injectable packages to environment IDs with glob patterns; read on activation.
- **WebMCP registration:** an exact live tool instance, addressed by an opaque `registration_id`; replacing a same-name tool invalidates the old handle.

## Components and runtime

- **Observer:** discovers environments/artifacts and reports activity; failed reports are dropped rather than queued.
- **Environment service:** manages activation, recent-environment queries, and detail composition.
- **Artifact service:** persists static artifacts and reads injectable packages from local stores.
- **Agent plugin:** supplies the shared Rook skill, resolved service URL, and compaction/recovery guidance to a host harness.
- **Rook client:** read-only web inspection of environments and artifacts.
- **`ROOK_HOME`:** runtime directory for SQLite, configuration, generated files, personal artifact store, and logs; default `~/.rook`.
- **`ROOK_PORT`:** loopback service port; default `7665`.
