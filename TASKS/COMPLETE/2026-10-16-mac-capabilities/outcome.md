# Outcome: Mac application guidance, skills, and AppleScript capabilities

Status: complete and merged locally into `main` (no remote push). Final state `d50a09b`.

## What shipped

- Native observer discovers, from the focused app's own bundle only, `Contents/Resources/Agent/agents.md`, `Agent/skills/<name>/SKILL.md` (plus supporting text files) and `.sdef` dictionaries (paths, component, declared suites with descriptions, include references). It never resolves includes, runs scripts, or modifies apps.
- Service stores new `agents_md` and `applescript` capability types (schema v4) and renders one `applescript/SKILL.md` index with a terse foreground/focus primer.
- Web client shows `agents.md · N` / `applescript · N` chips. The AppleScript page shows the skill's on-disk path and each dictionary's raw `.sdef` XML. Copy path works inside the Chrome side panel.

## Commits (all local)

| Piece | SHA |
| --- | --- |
| Service contract | `112e68e`, `4e5c976` |
| Service SPA direct routes | `1cd2880` |
| Native discovery | `2076a83` |
| Client rendering | `68d4d63` |
| Focus primer | `078f04d` |
| Non-focus QA + `/private` path fix | `c70e829` |
| Integration merge into main | `4d252ae` |
| UI follow-ups (user feedback) | `56a045e`, `d50a09b` |

Prerequisite awareness task: `TASKS/COMPLETE/2026-10-16-mac-observer/`.

## Validation on final main (Node 26.4.0, Swift 6.3.2, macOS 27.0.1 arm64)

```sh
(cd service && npm test && npm run typecheck && npm run build)   # 72/72, pass, pass
swift test --package-path observers/mac                           # 31/31
swift build --package-path observers/mac -c release && python3 observers/mac/Tests/runtime-smoke.py
(cd client && npm run typecheck && npm run build)
scripts/qa.sh                                                     # 22/22 (real service + browser)
node TASKS/COMPLETE/2026-10-16-mac-capabilities/qa/qa-nonfocus.mjs           # all PASS
```

Red-to-green evidence is in each handoff (`service-handoff.md`, `discovery-handoff.md`, `client-handoff.md`). Notable reds: 9 failing service tests before the handlers; 4/4 client tests before rendering; native compile-red before lifecycle; deterministic red for SPA direct links (404 vs 200) and for `/private/tmp` bundle discovery.

## Defects found and dispositioned

- Direct links to `agents.md` / `applescript` returned 404 (service SPA allowlist). Fixed `1cd2880`.
- Bundles under `/tmp` or `/var` failed discovery (`standardizedFileURL` comparison). Fixed with a lexical check; symlinks still handled by realpath and `O_NOFOLLOW` traversal.
- After live QA the user reported: blank Mac rows and a non-clickable row (a stale served client bundle), a redundant generated-skill row, a name box, a disclaimer, generated-skill text, JSON-converted dictionaries, and a non-working Copy path. All fixed in `56a045e` / `d50a09b`. Copy path failed because the Clipboard API is blocked in the extension's cross-origin iframe; the client now falls back to a user-gesture copy and the iframe has `allow="clipboard-write"`.
- The Codex usage limit stopped three workers mid-task; they were restarted on Claude Sonnet 5.5 with their partial work preserved.

## Design decision to be aware of

The AppleScript page shows raw `.sdef` text, so the service reads each saved `.sdef` path from disk at request time (never stored). It opens only paths ending in `.sdef`, skips symlinks, files over 4 MiB, non-UTF-8 files and anything past an 8 MiB response budget, and logs nothing. A missing file shows "Dictionary file unavailable". Documented in `ARCHITECTURE/environment-service.md`.

## Not done / caveats (stated, not hidden)

- **Fresh-agent Finder proof was not run.** The planned checkpointed test (a fresh agent reads the skill, consults the `.sdef`, creates a disposable Finder folder, with independent disk verification) was closed by user acceptance rather than executed. The user reported the agent working with the skill; no automated evidence of an AppleScript write exists. No Automation permission boundary was observed, and no TCC bypass or shell substitute was used.
- Focus timing was not asserted by automation (the user performed the live focus pass; concurrent human focus changes made worker timing evidence unreliable). `qa/qa-product.mjs` (live fixture-app focus loop) was not completed.
- Live QA ran on production port 7665 at the user's explicit direction rather than in a temporary home; temp-home runs cover `scripts/qa.sh` and `qa-nonfocus.mjs`.
- Real OS lock/sleep and app quitting remain unverified (injected tests only). Only this Mac/toolchain is verified.
- Finder/Notes skill files saved before the primer merged regenerate the next time those apps are reported.
- The original `esbuild` SIGKILL during a parallel `npm test` (observer task) remains unexplained; it has not recurred.

## Hands-on walkthrough

```sh
cd <repo>
scripts/run.sh                       # service (production defaults) - or set ROOK_HOME/ROOK_PORT for an isolated demo
scripts/mac-observer.sh start        # per-user Swift helper
# Focus Finder, Notes or Chrome, then open http://127.0.0.1:7665/rook/client/
curl -s http://127.0.0.1:7665/rook/environments | python3 -m json.tool | grep -E 'mac:|applescript|agents_md'
ls ~/.rook/capabilities | grep mac   # each app has applescript/SKILL.md only
scripts/mac-observer.sh stop && scripts/run.sh stop
```

Click an environment, then its `applescript` row, then a dictionary to read the raw XML.
