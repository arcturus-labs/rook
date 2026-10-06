# Rook client

A simple inspection UI in [`client/`](../client/), not a chat application. Reads the backend environment view through its API rather than accessing SQLite or maintaining a separate source of truth.

## Responsibilities

- Use the environment service's [list environments endpoint](environment-service.md#list-environments) to display environments; default to active environments.
- Use [get environment](environment-service.md#get-environment) to retrieve full capabilities, reminders, and metadata.
- Give users visibility into what Rook sees and makes available to agents.

## Future behavior

Environment ordering, recently active environments, richer lookup such as search, richer content inspection, and capability approval/rejection workflows. External capability delivery requires user authorization; automated review supplements rather than replaces it.
