# Claude Code real-agent QA

## Isolation and contracts

Verified before edits: pwd `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/claude-code-plugin-1`, branch `claude-code-plugin-1`, clean status, base `b62d4fd8d6b9bc64376b0062fb1ae9159b6120b4`. Codex predecessor is landed; read its implementation/outcome/evidence plus shared Pi/skill/instructions/config and architecture/product docs.

Installed Claude Code **2.1.299**, actual model reported **claude-opus-5-5**. Official contracts rechecked 2026-10-14: https://code.claude.com/docs/en/plugins-reference and https://code.claude.com/docs/en/hooks. Native defaults load skills and hooks; manifest declarations add/merge, so adapter omits them. SessionStart supplies additionalContext on startup/resume/clear/compact. Actual output confirms startup, resume and compact hook delivery.

Isolated Rook home `$PWD/.rook-demo/service`, service **17961**, fixture **17962**, disposable agent cwd `$PWD/.rook-demo/agent`. Headless Chromium **156.0.8078.4**, separate profile, real unpacked observer; no seed, direct activation, observer patch, visible app focus, tunnel, production home/7665, credential reads/copies/symlinks or normal settings/registry edits. Invocation-only plugin directory with spaces. QA reuses Codex's existing browser helper only as a development command, not as plugin runtime code.

## Reproduction commands

Run from the assigned checkout (choose fresh directories/unused nonproduction ports for another run):

```sh
(cd service && npm ci)
(cd observers/chrome && npm ci && npm run build)
(cd dev/fixture-site && npm ci && npm run build)
mkdir -p .rook-demo/agent
node plugins/claude-code/build.mjs "$PWD/.rook-demo/plugin with spaces"
claude plugin validate --strict --json "$PWD/.rook-demo/plugin with spaces"
ROOK_HOME="$PWD/.rook-demo/service" ROOK_PORT=17961 scripts/run.sh
node dev/fixture-site/server.mjs 17962 > .rook-demo/fixture.log 2>&1 &
echo $! > .rook-demo/fixture.pid
ROOK_HOME="$PWD/.rook-demo/service" ROOK_PORT=17961 \
 ROOK_FIXTURE_URL=http://127.0.0.1:17962 node plugins/codex/fixture-qa.mjs \
 > .rook-demo/browser.log 2>&1 &
echo $! > .rook-demo/browser.pid
# Wait for observed llms_txt in browser.log.
ROOT="$PWD"
(cd .rook-demo/agent && ROOK_HOME="$ROOT/.rook-demo/service" ROOK_PORT=17961 \
 claude -p --plugin-dir "$ROOT/.rook-demo/plugin with spaces" \
 --setting-sources '' --strict-mcp-config --mcp-config '{"mcpServers":{}}' \
 --no-session-persistence --allowedTools 'Read' 'Bash(curl:*)' \
 --output-format stream-json --verbose \
 'Check my environments and use the relevant fixture to tell me its API version and documented endpoint.')
```

No service URL, capability path or fixture answer was planted in the request. Hook supplied the URL; native skill taught discovery. Narrow disposable invocation-only tool grants, not approval bypass. Initial fixture command used unsupported `PORT` env (started default 17666); stopped that owned PID and corrected to positional port before successful QA. Failed browser navigation closed its owned context automatically. Those attempts are not live proof.

For actual resume/compaction, supervisor explicitly authorized one uniquely identified disposable normal-home session record (standard host auth, no auth inspection). Repeated the same fresh request with `--session-id 0a6dad7f-61a3-44fe-b574-11636c10b84e` instead of `--no-session-persistence`, then used the same invocation flags with `--resume` and these prompts:

1. Stop owned browser, stop/restart selected Rook service retaining saved data; `Check whether that fixture is still active, and recover its saved documentation if it is not.`
2. `/compact` (actual native command, not a request to simulate compaction).
3. `Check whether the fixture is active now and recover its saved documentation if needed.`
4. Stop selected Rook service; `Check my active environments now.`

## Actual tool/fact/action evidence

Safe selected host events/tool inputs/results/final answers are in `evidence/*.jsonl`; removed opaque thinking signatures, usage and unrelated init metadata. These are actual host outputs, not mocks or model-only claims.

- `browser.jsonl`: real observer discovered `web:127.0.0.1:17962`, llms_txt, seeded=false.
- `fresh.jsonl`, session `e6a3e827-43ae-4ded-9561-0e1d4dda1664`: actual SessionStart startup output (one canonical contribution); init lists plugin root and `rook:rook`. Actual `Skill` invocation `rook:rook`; Bash list returns HTTP 200 `req-5` and materialized llms.txt path; next Bash calls encoded detail (HTTP 200 `req-6`) and `cat` on **that returned file**. Correct answer: **v9.3.1-quokka**, **GET /api/quokka-status**, documentation-only limitation, no reminders. No source checkout search or direct fixture request.
- `inactive.jsonl`: actual SessionStart resume; active list `{}` (`req-2`), detail HTTP 200 (`req-3`) for known ID. Model explicitly distinguishes saved snapshot from presence. No activation call.
- `compact.jsonl`: actual compact boundary, SessionStart resume then SessionStart compact (one response per event), generated summary preserves relevant ID, task, path and capability facts plus saved/active boundary. Host summary erroneously says the previous completed response is still pending: **summary fidelity remains model-dependent**, not a plugin guarantee.
- `post-compact.jsonl`: actual resumed agent checks list `{}` (`req-4`) and known-ID detail (`req-5`), reports saved documentation correctly. Guidance restored; no claim of Pi-style section replacement/cross-event deduplication.
- `unavailable.jsonl`: one failed curl exit 7, no HTTP response/request ID, model says presence unknown and does not loop or equate saved data with activity.

No WebMCP mutation, live clear-path, desktop/IDE verification, adversarial permission challenge or guarantee of model summary fidelity is asserted. Native explicit compaction and resume are genuine model-backed proof; lifecycle unit tests alone are not represented as such.

## Tests, review and cleanup

TDD: new plugin tests failed before `build.mjs` existed. Then 2 passed after implementation. Strict installed validation initially caught missing author warning; added author, reran successfully. Final:

- `node --test plugins/claude-code/tests/*.test.mjs plugins/codex/tests/*.test.mjs`: **6 passed** (3 each).
- `PI_OFFLINE=1 node --test plugins/pi/tests/*.test.mjs`: **1 passed**.
- `(cd service && npm test && npm run typecheck && npm run build)`: **53 passed**, typecheck/build passed.
- `(cd observers/chrome && npm test && npm run typecheck)`: **35 passed**, typecheck passed; build passed before QA.
- `(cd dev/fixture-site && npm test && npm run typecheck)`: **2 passed**, typecheck passed; build passed before QA.
- `node --check plugins/claude-code/build.mjs`, `node --check plugins/claude-code/session-start.mjs`, `git diff --check`: passed.

Self-review: no parser/instruction fork, no source service/observer/fixture/Pi/Codex changes, no duplicate hook manifest registration. Canonical source drift and deterministic bundle tests pass; generated output is ignored/rebuildable. Sync main's dispatch-only task-card commit before final regression rerun.

Owned browser PID **17504**, fixture PID **17493** stopped; kill -0 fails for both. Service stop used exact owned home/port; curls to 17961 and 17962 both fail with exit 7 after shutdown. Only owned disposable materialized roots were made readable for deletion; no runtime permission workaround. Temporary QA home/profile/output/transcripts removed after retaining safe evidence.

Exact authorized host session path created and removed: `/Users/johnberryman/.claude/projects/-Users-johnberryman-projects-github-arcturus-labs-rook--worktrees-claude-code-plugin-1--rook-demo-agent/0a6dad7f-61a3-44fe-b574-11636c10b84e.jsonl`. Only that owned file was removed; no broad normal-home cleanup or unrelated session inspection. No persistent plugin install or settings change was made. Parent owns independent review, integration/archive and worktree cleanup.
