# Real-agent QA evidence

## Isolation and loader

Worktree/branch verified before editing: `.worktrees/codex-plugin-1`, `codex-plugin-1`, clean; base `2d5ec004f595fb7dbc7c3446aff6625688cdf53e`.

Rook home `$PWD/.rook-demo/service`, port **17941**. Development fixture port **17942**. Chromium **156.0.8078.4**, headless isolated profile, real unpacked observer. `plugins/codex/fixture-qa.mjs` browsed the built website and waited for Rook's active llms.txt, without seed data or direct activation calls. `evidence/browser.jsonl` records actual observation. Browser permissions and production observer focus logic were not patched or bypassed.

Package built with `node plugins/codex/build.mjs`. Actual CLI marketplace/add tests ran in disposable CODEX_HOME; authentication there was absent. Supervisor explicitly authorized a newly owned normal-home cache directory `~/.codex/plugins/cache/rook-codex-qa-6f6cdd4c/rook/0.1.0` with invocation-only enablement. It did not exist before creation. No normal settings/registry edits, credential reads/copies/symlinks or global install commands. Normal config SHA-256 was verified unchanged after QA; only this owned cache subtree was removed.

## Actual successful fresh run

```sh
ROOK_HOME="$PWD/.rook-demo/service" ROOK_PORT=17941 \
 codex --no-daemon exec \
 -c 'plugins={_default={enabled=false},"rook@rook-codex-qa-6f6cdd4c"={enabled=true}}' \
 --dangerously-bypass-hook-trust --skip-git-repo-check \
 -C "$PWD/.rook-demo/agent" --json -s workspace-write \
 -c sandbox_workspace_write.network_access=true \
 'Check my environments and use the relevant fixture to tell me its API version and documented endpoint.' \
 </dev/null
```

Trusted only the reviewed adapter for this invocation; local network permission was needed for Rook HTTP. Actual fresh thread `01a13c0a-61b3-7bf2-b94e-46a9364bb728`:

1. Read **installed plugin** `skills/rook/SKILL.md` from the uniquely owned cache.
2. Requested `/rook/environments` at supplied port 17941; HTTP 200, `req-c`.
3. Read the exact llms.txt path returned by Rook. Learned `v9.3.1-quokka` and `GET /api/quokka-status` from the document, not from prompt or fixture source.
4. Requested encoded known-ID detail; HTTP 200, `req-e`; included reminders/metadata.
5. Answered correctly, including documentation-only endpoint limitation.

Complete safe fixture-only command/output transcript: `evidence/fresh-agent.jsonl`. The owned rollout confirmed the actual SessionStart developer context contains URL and verbatim shared guidance once per contribution.

Earlier runs with overrides before `exec` were rejected as proof: model searched checkout sources for setup. A read-only sandbox also denied network initially. Corrected by placing the complete TOML table **after exec** and permitting local network in workspace-write. Those exploratory transcripts are not retained because one contained the disposable service ownership record; no credential data was inspected/exported. Final proof reads the installed native skill first and performs no checkout search.

## Resume, compaction and unavailable service

- Stopped owned browser, restarted isolated Rook with retained saved data. Actual `exec resume` asked “Check whether that fixture is still active, and recover its saved documentation if it is not.” Active list returned `{}`; known-ID detail returned saved document; model explicitly distinguished inactive from saved. No activation call. `evidence/inactive-recovery.jsonl`.
- Explicit owned stdio app-server `thread/compact/start` completed. `plugins/codex/compact-qa.mjs` stopped its own app-server, not the shared daemon. `evidence/compact.txt`. Subsequent resumed task recovered saved documentation and distinguished presence: `evidence/post-compaction.jsonl`.
- Forced **actual auto-compaction** with `exec resume -c model_auto_compact_token_limit=1000` and the same plugin flags. Task: “Without calling any tools, tell me the Rook service base URL in your instructions and the recovery route for a known environment ID.” Model correctly reported supplied URL, detail route and saved-inactive boundary. `evidence/forced-compaction-answer.jsonl`.
- Owned rollout timestamps: compaction at `20:16:49.277Z`, canonical developer contributions at `20:16:49.368Z` and `20:16:49.427Z`. Resume/compact each supplied one identical block. **Cross-event duplication is an observed host limitation**, approved by supervisor; no Pi-style replacement guarantee or speculative persistent deduplication.
- Stopped service and asked resumed agent “Check my active environments now.” One curl failed connection; model said presence unknown and did not treat saved documents as active or retry in a loop. `evidence/unavailable.jsonl`.
- Owner listing of disposable capabilities root failed (exit 1); actual agent successfully read API-returned known path. No chmod during workflow. Only disposable cleanup restores owner-read permission.

## Shutdown and validation

Owned browser PID 8834 and fixture PID 8290 no longer alive; selected managed Rook service stopped and port 17941 connection failed. Explicit compaction app-server stopped in finally. Temporary normal-home QA cache removed, normal config hash unchanged. No visible browser/app automation, production home/service access, publication or audio.

Checks:
- TDD: initial plugin test failed because build.mjs did not exist. Initial ESM bundle failed due to dotenv dynamic require; fixed with Node createRequire banner and regression test.
- `node --test plugins/codex/tests/*.test.mjs`: **3 passed** (canonical config parity, real installed loader, lifecycle/source/no-network tests).
- `cd service && npm test`: **53 passed**; `npm run typecheck`, `npm run build`: passed.
- `node --test plugins/pi/tests/*.test.mjs`: **1 passed** (installed Pi loader).
- `cd observers/chrome && npm test && npm run typecheck && npm run build`: passed.
- `cd dev/fixture-site && npm test && npm run typecheck && npm run build`: passed.
- `node --check` all four Codex scripts and `git diff --check`: passed.

## Limitations

Desktop local Codex support is documented, not runtime verified. No WebMCP mutation asserted; genuine observed llms.txt fulfills fixture proof. No model-driven personal reminder or third-party skill permission challenge was run; canonical boundaries remain unchanged. Compaction guidance is advisory for task-specific summary retention; restoration verified, cross-event deduplication not promised. Node PATH, local hook trust and managed policy remain host/operator requirements.
