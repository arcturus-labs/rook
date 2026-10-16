# OMP QA evidence

## Identity and isolation

Before edits: pwd `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/omp-opencode-plugins-1`; branch `omp-opencode-plugins-1`; `git status --short` empty; base `4a05e2d292e49fe140fb7dd3bfb233076b325e9e`. Installed `omp --version`: `omp/18.10.4`, standalone executable at `/opt/homebrew/bin/omp`. Official v18.10.4 types/shared-events/runner and discovery docs inspected. No host package shim.

Supervisor explicitly authorized normal authenticated OMP use, invocation-only overrides and disposable `--session-dir`. No worker credential/config inspection, export, copy or registry edits. Default authenticated model was `meta/muse-spark-1.3-contributor`; not substituted. Host stderr gave existing model compatibility warnings, not adapter failure. No raw stderr/private config retained.

Disposable `/tmp/rook-omp-qa-*` home/workspace, Rook port 17961, fixture port 17962; background Chromium 156.0.8078.4 observed the fixture through the actual unpacked observer, **no seed**. Owned observer, fixture and managed service stopped; disposable home, profile and sessions removed. Evidence replaces owned paths with `<QA>` and checkout paths with `<CHECKOUT>`, and retains only tool/fact/hook records (not process environments, credential data or full sessions).

## Commands

- `(cd service && npm ci --silent && npm run build)` — passed.
- `(cd observers/chrome && npm ci --silent && npm run build)` — passed.
- `(cd dev/fixture-site && npm ci --silent && npm run build)` — passed.
- `node --test plugins/omp/tests/adapter.test.mjs` before implementation — failed, missing adapter (TDD red).
- `node --test plugins/omp/tests/*.test.mjs` — 2 passed, including installed RPC loader with disposable config and spaced cwd/extension paths, unrelated skill and startup HTTP trap.
- `node --test plugins/pi/tests/*.test.* plugins/codex/tests/*.test.mjs plugins/claude-code/tests/*.test.mjs` — 7 passed.
- `git diff --check` — passed.

With `Q=$(mktemp -d /tmp/rook-omp-qa-XXXXXX)`, `mkdir "$Q/work space"`, `ROOK_HOME="$Q/rook" ROOK_PORT=17961`:

```sh
scripts/run.sh
node dev/fixture-site/server.mjs 17962
ROOK_FIXTURE_URL=http://127.0.0.1:17962/ node plugins/codex/fixture-qa.mjs
omp --cwd "$Q/work space" --no-session --no-extensions -e "$PWD/plugins/omp" \
  --no-lsp --no-pty --no-title --tools=read,bash --mode json --print --max-time 90s \
  'Check my environments and use the relevant fixture to tell me its documented API version and endpoint.'
```

Processes were launched individually in background with exact owned PIDs, not as an unattended pipeline. No expected facts, URL, ID or file paths were planted in the prompt. `evidence/omp/observer.json` proves observed llms_txt/no seed. `live.json` proves `read skill://rook`, successful Rook list/detail requests, API-returned file read, and final `v9.3.1-quokka` / `GET /api/quokka-status`. One initial shell command omitted assigning the supplied URL; the model corrected that local mistake once. This was not an outage retry loop.

## Recovery and compaction

A fresh native RPC session used the same flags except `--mode rpc --session-dir "$Q/sessions"` in place of print/no-session. Requests: `{type:'prompt',message:<same task prompt>}`, await agent_end, `{type:'compact'}`, `{type:'get_state'}`. Initial default compact refused `Nothing to compact (session too small)`; not claimed successful. Stored session was resumed after stopping observer and restarting only the owned service (active set cleared, saved data persisted):

```sh
omp --cwd "$Q/work space" --resume "$S" --session-dir "$Q/sessions" \
  --no-extensions -e "$PWD/plugins/omp" --no-lsp --no-pty --no-title \
  --tools=read,bash --mode json --print --max-time 60s \
  'Check whether that fixture is still active and recover its documentation using the previously learned environment ID.'
```

`recovery.json` proves active `{}` then known-ID detail success without a planted ID. For forced compaction, invocation-only overlay `compaction: {keepRecentTokens: 100}` allowed default snapcompact; continuation recovered the saved ID. Then `compaction: {keepRecentTokens: 100, methodOrder: [soft]}` and `--config "$Q/compact.yml"` forced actual model-backed soft summarization via native RPC `compact`. `soft-compaction.json` retains its successful response/summary and following continuation. The summary preserved task relevance, ID, URL and llms path; following list/detail again recovered inactive facts.

A disposable additional native probe extension returned unrelated `context: ['Preserve other extension context.']` on `session.compacting` and recorded only event name plus policy booleans. `probe.jsonl` proves the native hook ran and following before_agent_start had exactly one Rook section with known-ID recovery guidance. Probe did not supply fixture answers. Canonical additive context/prompt behavior is component-tested; backend-specific model retention is not universally guaranteed.

`first.json` is actual fresh-host outage proof collected before service startup: skill discovery, one curl connection-refused request, clear unavailable report; no retry loop or guessed port.

## Limits

llms.txt criterion passed; WebMCP mutation not exercised. No desktop UI/focus. Soft compaction and default snapcompact were exercised, not every OMP backend. Other extensions replacing the entire prompt afterward can supersede guidance. Authenticated CLI may perform its ordinary auth refresh internally; worker did not inspect credentials. All retained evidence is limited to synthetic fixture content. OpenCode remains unimplemented in this slice.
