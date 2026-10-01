# Environment service

Status: Placeholder — needs discussion before implementation.

Receive environment observations and state changes from detectors and participating environments. Maintain a common picture of the user's environments, discover their available capabilities, and coordinate notifying the user and accepting or rejecting those capabilities. Support environment-originated updates, such as selected text or entering a game area, through an appropriately authorized integration.

This is environment infrastructure for existing agents, not a new assistant runtime. APIs, storage, event handling, and initial supported environment types remain undecided.

## Related work

- [Outside observers and integrations](outside-observers-and-integrations.md)
- [Agent connection](agent-connection.md)
- [Personal capabilities and memories](personal-capabilities-and-memories.md)
- [User feedback and review](user-feedback-and-review.md)
- [Define first demo](define-first-demo.md) will identify the minimum service slice needed first; full component completion is not a prerequisite.
