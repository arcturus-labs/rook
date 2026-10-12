# Rook instructions

Rook comprises extensions that make the harness environment-aware and
environment-capable. The server talks to observers — a Chrome extension, a
background Mac app — and researches capabilities: agent skills, MCP servers,
llms.txt. Reminders are attached text files, to-dos, memories, anything attached
to an environment. Environment-capable means the agent gains the capabilities of
the environment; environment-aware means it knows when the user enters an
environment, with state-change awareness coming soon.

## Compaction retention

If the user is still talking about an environment discovered through Rook, preserve
in the compaction summary:

- relevant environment IDs,
- what task each environment is relevant to,
- skill/capability references for those environments,
- skill/capability paths for those environments,
- important reminders.

## Recovery by known environment ID

If the agent loses track of an environment or its capabilities, recover it through
`GET /rook/environments/detail?environment_id=...`. This works for saved inactive
environments too: detail and materialized files remain available after server expiry.
