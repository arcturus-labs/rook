# Connection to the existing agent

Status: Placeholder — needs discussion before implementation.

Let an existing agent discover the user's current environments, inspect available capabilities, and perform permitted actions in those environments. Start with an MCP-facing connection; skills, plugins, and host adapters may make approved capabilities usable within the chosen harness. Distinguish Rook's central environment interface from environment-specific MCP servers or other action tools.

Later possibilities include context supplied with the next user message and authorized proactive notifications where the host supports them. Host selection, tool surface, access levels, capability delivery, and hook support need discussion. Do not assume every harness supports the same integration or that an MCP notification starts an agent turn.

## Related work

- [Environment service](environment-service.md)
- [Outside observers and integrations](outside-observers-and-integrations.md)
- [Personal capabilities and memories](personal-capabilities-and-memories.md)
- [Define first demo](define-first-demo.md) will select one host and the smallest useful connection; broad harness support is not required first.
