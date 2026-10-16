# Outcome: Pi plugin — 1

Task: [pi-plugin-1](pi-plugin-1.md)
Completed: 2026-10-10
Worker: async `worker` (initial run on `openai-codex/gpt-6-sol`, quota-failed; relaunched on `meta/muse-spark-1.3-contributor:high`)

## Result

First Pi integration for Rook: a thin extension at `plugins/pi/` contributes a
harness-neutral skill at `plugins/skills/rook/` and injects the configured
service URL as a system-prompt section. Agents discover active environments
through the API and read returned capability/reminder paths — never by listing
materialized roots, which are now mode `0300`. A separate `dev/fixture-site/`
supports manual and automated QA. User-visible outcome: loading the extension
in Pi and asking about a browsed site's docs returns the right answer via
Rook, e.g. Fixture API `v9.3.1-quokka`.

## Decisions and artifacts

- `0300` (not `0711`) on `ROOK_HOME/capabilities` and `ROOK_HOME/reminders`
  roots only; user explicitly approved losing their own listings. Accident
  barrier, not a sandbox. Rationale and rounds in [brainstorm](WIP/brainstorm.md).
- Shared skill lives outside the extension (`plugins/skills/rook/`), drops
  into any Agent Skills host unchanged; extension points at it via
  `resources_discover`. No registered tool, installer, packaging, or
  activate/deactivate mentions.
- New `dev/fixture-site/` instead of migrating Chrome test fixtures (left untouched).
- Environment-supplied skills/reminders are context, not authorization.
- Checklist and evidence: [todos](WIP/todos.md); CLI discovery: [cli-discovery.json](WIP/cli-discovery.json).

## Validation and independent QA

- Tests/checks: service 15/15 + typecheck/build; extension runtime 1/1 (Pi
  1.1.0); extension typecheck; fixture 1/1; Chrome observer regression 13/13
  (real Chromium MV3 E2E); fresh CLI discovery exit 0; `git diff --check` clean.
- Product QA (manual walkthrough, passed 2026-10-10): fixture already active
  on the real service (`web:127.0.0.1:17666` with `llms.txt`, curl-confirmed);
  fresh `pi -e plugins/pi` session answered `v9.3.1-quokka` on first attempt.
  Control run against an empty service correctly returned `{}` and asked for
  clarification instead of hallucinating. Deliberate `ls` of both roots fails
  with EACCES while API-returned paths read fine.
- Limitations: none open; compaction behavior of the prompt section not
  explicitly exercised beyond rebuilt-prompt tests.

## Integration

- Branch/commit/merge: `pi-plugin-1` → main as `6de6ab7` (commits `59a6165`,
  `17223cc`, `1726f6b`, `1c02744`); no conflicts; post-merge service tests 15/15.
- Cleanup: worktree removed, branch deleted, QA processes stopped, disposable
  demo data removed (required restoring owner read on `0300` roots first).

## Hands-on walkthrough

```sh
# Terminal 1 — isolated service + fixture (never ~/.rook or port 7665):
cd /path/to/rook
export ROOK_HOME="$PWD/.rook-demo/qa" ROOK_PORT=17665
scripts/run.sh
node dev/fixture-site/server.mjs   # http://127.0.0.1:17666

# Browser — QA Chrome profile, observer pointed at port 17665:
# visit http://127.0.0.1:17666/, wait a few seconds, then:
curl -sS http://127.0.0.1:17665/rook/environments
# expect web:127.0.0.1:17666 with an llms.txt capability

# Terminal 2 — fresh agent:
pi -e /path/to/rook/plugins/pi
# ask: "what version of the Fixture API does this site document?"
# expect v9.3.1-quokka via skill load → GET list → returned-path read

# Permission check + cleanup:
ls "$ROOK_HOME/capabilities"   # expect Permission denied
scripts/run.sh stop            # same ROOK_HOME/ROOK_PORT exports
```
