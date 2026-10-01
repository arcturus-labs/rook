# Outside observers and environment integrations

Status: Placeholder — needs discussion before implementation.

Connect the user's actual environments to the service. Possible integrations include a Mac accessibility daemon that detects applications and detailed app context; a Chrome extension that observes pages, visible text, and selections and can perform authorized page changes or interactions; and participating environments that directly report their own state changes.

Preserve useful subtype detail such as vaults, channels, workspaces, and projects rather than only identifying the foreground app. Browser integration may help overcome cold start on sites without published agent capabilities. Logged-in access, permissions, supported actions, event transport, and which observers to build first remain undecided; access to a browser session is not blanket authorization to use account data or perform actions.

## Related work

- [Environment service](environment-service.md)
- [Agent connection](agent-connection.md)
- [Define first demo](define-first-demo.md) will select the minimum real-environment integration needed; this does not require implementing every observer or platform.
