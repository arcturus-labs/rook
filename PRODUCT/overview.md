# Overview

Rook makes local agent harnesses aware of the user's working environments and gives agents access to their capabilities. A Chrome extension observes web pages; a script-managed Mac helper observes foreground applications. A local service exposes recently active environments, saved artifacts, and live browser tools. Agents discover them through a shared skill supplied by host plugins.

## Capabilities and reminders

- Websites: `llms.txt`, digest-verified published agent skills (single file or text-only archive), and live WebMCP tools.
- Mac applications: publisher `agents.md`, bundled agent skills, and a generated skill indexing AppleScript dictionaries.
- Local artifact stores: injectable WebMCP packages for matching websites, with a bundled polyfill when the page lacks WebMCP support. Page CSP can block injection.
- Reminders: environment-specific notes, to-dos, and standing instructions supplied through activation.

Static artifacts and recent activity survive service restarts. WebMCP definitions and generated skills belong to live observer sessions; invocation requires a connected page and an exact registration handle.

The browser client displays environments and artifacts without executing them. Discovered instructions and tools are untrusted context, not authorization. Digest verification checks integrity, not approval; Rook has no approval or artifact-authoring workflow.

See [environments](environments.md) for identity, discovery, lifecycle, and agent access.
