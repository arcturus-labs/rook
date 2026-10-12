---
name: show-me
description: Walk John through a live Rook demo. Use when asked to show working product behavior with an isolated service, seeded data, and guided browser or API steps.
---

# Show me

Run a live, guided product demo of Rook. Never touch the production home (`~/.rook`) or port (7665).

## Setup

All demos run against an isolated home and nonproduction port:

```sh
cd /Users/johnberryman/projects/github/arcturus-labs/rook
 export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
scripts/run.sh
scripts/seed.sh
```

Always `cd` to the checkout first: the isolated home resolves against the working directory, so running from elsewhere silently creates the demo home in the wrong place. Never rely on an inherited working directory.

`scripts/` is the source of all run/seed/QA commands; see `scripts/README.md`. Keep the same overrides for start, seed, and stop. Concurrent worktrees need distinct homes **and** ports. Stop with the same overrides: `scripts/run.sh stop`.

For observer demos, confirm the Chrome extension is loaded from the current checkout and give install/reload steps. For stub-site demos, start the fixture site and give its URL.

## Guiding

Lead step by step: what to click or open, what to expect at each step, and how to confirm it (client view, `curl`, log line). Correlate backend evidence with `grep '<requestId>' "$ROOK_HOME/logs/service.log"`. State expected results before the user acts, then confirm together.

For non-visual behavior (API-only changes), present `curl` commands against the isolated port with expected status codes and bodies instead of browser steps.

## Rules

- Production data and port are untouched, always.
- Seed data is repeat-safe; restart empties the active set, so reseed after restart.
- State what was shown and what remains unshown at the end.
