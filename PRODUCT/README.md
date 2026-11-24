# Product

Rook connects local agent harnesses to the websites and Mac applications the user works in. See [overview](overview.md), [environments](environments.md), and [vocabulary](vocabulary.md).

## Components

- **Observers:** Chrome extension for web pages; script-managed Mac helper for foreground applications. Discover published artifacts and report activity, subject to platform access controls.
- **Environment service:** loopback HTTP API for activation, recent presence, saved details, and live WebMCP invocation.
- **Artifact service:** saves capabilities, reminders, and metadata; reads local stores of injectable WebMCP packages. No version-review or approval workflow.
- **Agent plugins:** shared on-demand skill and service/recovery guidance for Pi, Codex, Claude Code, OMP, and OpenCode v2. No custom agent tools or unsolicited environment-update messages.
- **Rook client:** read-only browser inspection, also embedded in Chrome's side panel.

## Setup guide

[`docs/rook-setup.md`](../docs/rook-setup.md) is the agent-readable installation and verification guide. It covers the service, observers, host integrations, permissions, and a working demo.

Update and follow the guide whenever changing startup/shutdown, configuration defaults, database reset requirements, observer permissions or discovery, plugin installation, or demo behavior.
