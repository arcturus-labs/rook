# Vocabulary

The shared terms used across Rook's product and architecture documentation. One spelling per concept.

## Environments

**Environment** — a context the user is actually working in or interacting with: a web application (website or page), native application, mobile application, physical location, real-life event, or physical object (such as a consumer EEG headset, 3D printer, or espresso machine). Environments are what Rook observes, remembers, and makes available to agents.

**Environment-aware** — the harness knows when the user enters an environment; state-change awareness is coming soon.

**Environment-capable** — the agent gains the capabilities of the environment.

**Environment identity** — the name of an environment, derived from what it is rather than from what noticed it. Two observers seeing the same thing report the same identity. Web environments are `web:<normalized URL>`; Mac environments are `mac:<application>`.

**Environment hierarchy** — environments nest. A site, a project inside it, and a document inside that are distinct environments, and artifacts can hang off any level independently. The surface the user is on always becomes an environment; ancestor levels become environments only when they carry artifacts of their own.

**Activation / activity window** — an environment activates when an observer reports it. Active environments are those activated within the service's activity window, a query over the saved activation time rather than stored state; environments outside the window remain saved, readable and usable. There is no deactivation operation and nothing to expire.

## Artifacts

**Artifact** — anything attached to an environment. The umbrella term covering capabilities, reminders, and metadata.

**Capability** — an artifact an agent can put to work. Agent skills, `llms.txt` files and raw WebMCP bundles with generated skills are implemented, including digest-verified agent skills, single-file or archive, published at a website's `/.well-known/agent-skills/` index. WebMCP browser discovery and invocation remain future work. MCP servers, A2A agent cards, and other agent types are future examples, not current behavior.

**Reminder** — notes carried along with an environment. A to-do list, things worth remembering next time, standing instructions for working here.

**Metadata** — descriptive facts about the environment itself, such as its URL, title, and icon.

**Personal** and **public** artifacts — personal artifacts are authored by the user and editable by them; public artifacts are published by whoever owns the environment. Rook keeps the two separate: incoming public content never overwrites personal content.

**Materialization** — producing agent-readable filesystem files from saved artifacts under `ROOK_HOME/{capabilities|reminders}`. Materialization does not change active presence.

## Components

**Observer** — discovers environments and their artifacts and reports them to Rook. Observers discover; they do not decide what the findings mean or what an agent may use. Reporting is best-effort: if Rook is not running, observations are dropped rather than queued.

**Environment service** — answers which environments are recently active, combines incoming artifacts with saved ones, and makes permitted capabilities available to agents.

**Artifact store** — a directory of artifacts bound to environments by an `index.json` with `.gitignore`-style patterns over the environment id; Rook reads it on every activation. A `webmcp` entry is an injectable package the Chrome observer runs in the matching page.

**Artifact service** — stores artifacts by environment, tracks versions of public content and the user's approval decisions, and supplies saved artifacts when an environment activates.

**Rook client** — the browser views showing what Rook currently sees: recently active environments and their artifacts.

## Runtime

**`ROOK_HOME`** — the directory holding Rook's runtime state: the SQLite database, materialized capability and reminder files, and logs. Defaults to `~/.rook`.

**`ROOK_PORT`** — the port the local service listens on. Defaults to `7665`.
