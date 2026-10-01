# User-facing feedback and capability review

Status: Placeholder — needs discussion before implementation.

Give the user a way to understand what Rook sees and does, inspect actual capability contents, and accept or reject capability access. Make relevant state-sharing and action permissions understandable without intruding on the user's existing application or agent experience. Automated safety review may help later but cannot guarantee safety or replace user authorization.

Whether this needs a separate client is open: the agent interface, browser extension, or a small inspection app may provide the necessary surface. This is not a replacement chat client. Audience, UI technology, approval workflows, and how much visibility the first release needs remain undecided.

## Related work

- [Environment service](environment-service.md)
- [Personal capabilities and memories](personal-capabilities-and-memories.md)
- [Agent connection](agent-connection.md)
- [Define first demo](define-first-demo.md) will choose the smallest sufficient feedback/permission surface, not require a complete standalone application.
