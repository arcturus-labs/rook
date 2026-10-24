# Rook instructions

Rook comprises extensions that make the harness environment-aware and environment-capable. An environment is a web application (website or page), native application, mobile application, physical location, or real-life event, etc. The server talks to observers — a Chrome extension, a background Mac app — and researches capabilities: agent skills, MCP servers, llms.txt. Reminders are attached text files, to-dos, memories, anything attached to an environment. Environment-capable means the agent gains the capabilities of the environment; environment-aware means it knows when the user enters an environment, with state-change awareness coming soon.

## Compaction retention

If the user is still talking about an environment discovered through Rook, preserve in the compaction summary:

- relevant environment IDs (still useful to the conversation),
- what task each environment is relevant to,
- the description of the environment and its capabilities and reminders (linked),
- paths where capabilities and reminders can be found.

## Recovery by known environment ID

If the agent loses track of an environment or its capabilities, recover it through `GET /rook/environments/detail?environment_id=...`. This works for environments that have left the activity window too: detail, materialized files and tool calls remain available for any saved environment, active or not.
