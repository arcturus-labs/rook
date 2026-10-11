# Shared environment lifecycle guidance

One source for every host. This file lives at `plugins/environment-lifecycle.md` and is
the only Rook-authored copy of the compaction/recovery guidance. Host integrations
(Pi today; other hosts later) reference or inject this content — they never fork it.

## Why this exists

Leaving a webpage is not abandoning its concepts: the user may still be talking with
the agent about that environment. The observer only reports presence; the service
expires stale presence. Neither event ends conversational relevance. Without explicit
guidance, a compaction summary can drop environment IDs, skill/capability references,
and reminders, and the agent then unexpectedly loses access to services it was using.

## Compaction retention

If the user is still talking about an environment discovered through Rook, preserve
in the compaction summary:

- relevant environment IDs,
- what task each environment is relevant to,
- skill/capability references for those environments,
- important reminders.

## Recovery by known environment ID

If the agent loses track of an environment or its capabilities, recover it through
`GET /rook/environments/detail?environment_id=...`. This works for saved inactive
environments too: detail and materialized files remain available after server expiry.

## Presence boundaries

- Detail reads do not refresh active presence.
- Conversation does not refresh active presence.
- Conversation can continue using saved detail and capabilities after server expiry.
