# Outcome: External observers — 1 (Chrome)

Merged to `main` as `b354050`. Branch and worktree removed. No remote push.

## Commits

- `ae6b144` implementation plus show-me round 1 fixes
- `cbe64ba` show-me rounds 2 and 3 revisions
- `0ef67be` documentation reconciliation

## Shipped

Unpacked Manifest V3 Chrome extension in `observers/chrome/`. Identity is `web:<host>/<path>` with the scheme excluded, so HTTP and HTTPS are one environment. The visited URL activates whatever its content type; failed loads activate nothing. Ancestors activate only where their own `llms.txt` is found, and only a direct non-redirected `text/*` response that is not HTML becomes a capability. Presence is attention-based: a surface left before the threshold is a passing glance and is dropped, one held longer is retained. Chrome's per-site access control governs exclusion; the extension holds no denylist and always probes with credentials. On startup the observer reconciles service presence against its own memberships.

## Validation

Extension 13/13, service 12/12, isolated client QA 12/12; typechecks and builds green on merged `main`. User drove the product across three show-me rounds and gave explicit approval.

## Deferred

Recorded in [external-observers-future](../../KANBAN/external-observers-future.md): observer-scoped presence ownership in the service, and observing visible-but-unfocused pages.

## Notes

Rounds 6 and 7 were conducted as a direct user-to-worker conversation and recovered into the brainstorm after the fact. Presence reconciliation is deliberately blanket: it can clear retained surfaces and another observer's `web:` presence, accepted knowingly pending observer-scoped ownership.
