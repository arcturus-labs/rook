# Task execution: Archive-based well-known agent skills

Official task: [well-known-agent-skills-archives](./well-known-agent-skills-archives.md)
Task directory: `TASKS/COMPLETE/2026-10-14-well-known-agent-skills-archives/` (planned under `TASKS/WIP/`)
Rationale and decisions: [brainstorm.md](./brainstorm.md) (section names cited below as "brainstorm: <section>"; Q1–Q8 are its open questions, with defaults assumed here)
Worker/session: native async `worker`, `claude-bridge/claude-sonnet-5-5:medium` (fallback `openai-codex/gpt-6.1-sol:medium` on errors/timeouts/rate limits).
Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/well-known-agent-skills-archives` (provisioned by orchestrator)
Branch: `well-known-agent-skills-archives`
Base commit: planning commit on clean main (exact SHA recorded on the official task at dispatch)

Worker owns test-first implementation, validation, independent product QA, the PRODUCT/ and ARCHITECTURE/ updates, the outcome, and routine local integration. Track progress by checking boxes with a short ` ~ ` note. For every test-first slice record the red run (failing test name/output summary) before the green run in the note, since the predecessor's ordering could not be reconstructed. Escalate only for a genuinely omitted requirement or a decision outside brainstorm Q1–Q8 defaults; if the user changed an answer, the orchestrator updates brainstorm first.

## Checklist

All items were executed; commands, counts, red/green notes and QA evidence are recorded in [outcome.md](./outcome.md) rather than per item.

### Orientation and setup

- [x] Verify cwd/branch/worktree match the header and main checkout is untouched; stop if launched elsewhere (never create a worktree or work from main).
- [x] Review `AGENTS.md`, `PRODUCT/`, `ARCHITECTURE/external-observers.md`, `environment-service.md`, `artifact-service.md`, the brainstorm (all sections, especially bounds, binary policy, stub demos) and the predecessor outcome in `TASKS/COMPLETE/2026-10-14-well-known-agent-skills-single-file/outcome.md`.
- [x] Confirm any user answers to brainstorm Q1–Q8 (orchestrator note); apply defaults otherwise. ~ All eight confirmed with recommended defaults on 2026-10-15; see answered Q1–Q8 in brainstorm.
- [x] Baseline: `cd observers/chrome && npm ci && npm test && npm run typecheck && npm run build`; `cd service && npm ci && npm test && npm run typecheck && npm run build`. Record counts (predecessor: 60 observer tests passing).
- [x] Check client tests for dependence on the seeded example set (`grep -n "examples\|seed" client/tests/client.spec.ts scripts/*.ts service/tests`) so the seed slice below knows what it may affect.

### Slice 1 — Test builders and bounded decompression (brainstorm: Extraction library options, Archive bomb bounds)

- [x] Write failing tests first for the bounded stream helper (`src/archive-stream.ts`): gunzip of valid data returns exact bytes; output capped at N bytes cancels the reader and rejects without inflating further; ratio cap (`20 × compressed + 64 KiB`) trips on a gzip bomb; deadline/`AbortSignal` aborts mid-stream; truncated stream and trailing garbage reject; concatenated gzip members are counted, not trusted.
- [x] Add `tests/archives.ts` builders: a minimal test-only tar writer able to emit hostile headers (traversal, absolute, backslash, symlink/hardlink/device/FIFO types, duplicate and case/NFC collisions, PAX/GNU long names, bad checksum, truncated, trailing data, lying sizes), a test-only ZIP writer (stored/deflate, encryption/ZIP64/overlap/CRC/size lies, Unix-symlink mode, data descriptors), real `zlib` for gzip/deflate, `digestOf` from `tests/skills.ts` computed independently of production code.
- [x] Implement `archive-stream.ts` until green (uses `DecompressionStream`; no new dependencies; Node 24 and Chrome 103+ semantics). Verify `DecompressionStream('gzip')` and `('deflate-raw')` exist in the extension service-worker context during the e2e slice (record the result).

### Slice 2 — Path, collision and text policy (brainstorm: Path and collision safety, Binary-file policy)

- [x] Failing tests first for `src/archive-files.ts`: each unsafe path class from the brainstorm (`..`, absolute, empty/`.` segments, backslash, colon, control chars, trailing dot/space, >255-byte segment, >512-byte path, single leading `./` allowed, anything else rejected); exact duplicates, NFC+lowercase collisions and file/directory conflicts reject; per-file/total/entry-count caps; non-UTF-8 and NUL files reject with the binary category; root `SKILL.md` required exactly (case-sensitive, no wrapper directory); directories are validated and dropped.
- [x] Add an **oracle test** that imports the real service `skillData` (`service/services/artifact/validation.js`) and asserts every file map accepted by `archive-files.ts` passes it, and that inputs the observer rejects are not required to pass (drift guard).
- [x] Implement `archive-files.ts` until green; reuse `skillFrontmatterName`/`validSkillName`; export typed failure categories only (never messages containing paths).

### Slice 3 — tar reader (brainstorm: Format policy, tar)

- [x] Failing tests first (`tests/archive-tar.test.ts`): real-shaped fixtures matching Evil Martians (GNU `ustar␠␠`, explicit directory entries, 10240-byte padding) and Cloudflare (POSIX `ustar`, no directory entries, deep paths); PAX `x` path/size, PAX `g` tolerated unless it carries path/size/linkpath, GNU `L` long name applying to one entry only; rejects for every link/special/sparse/base-256/bad-checksum/unterminated/non-zero-trailer/overrun case; decompression-bomb and many-small-entries tar.
- [x] Implement `src/archive-tar.ts` (pure, over `Uint8Array`, no `chrome.*`, no network) until green.

### Slice 4 — ZIP reader (brainstorm: Format policy, ZIP)

- [x] Failing tests first (`tests/archive-zip.test.ts`): stored and deflated multi-file, data descriptors, directory entries, UTF-8 names; rejects for encryption, ZIP64, multi-disk, EOCD/central inconsistency, local/central name mismatch, overlapping or out-of-range entries, summed ranges over archive size, non-UTF-8 names, Unix symlink/device modes, CRC and size lies (declared small / actual large), ZIP bomb and quine-style overlap; deflate output counted while streaming through `archive-stream.ts`.
- [x] Implement `src/archive-zip.ts` (including a small CRC-32) until green.

### Slice 5 — Index and probe integration (brainstorm: Proposed behavior, Cross-cutting design)

- [x] Rewrite/extend `tests/agent-skills-index.test.ts` first: `SkillEntry` carries `type`; archive entries are returned (not merely counted); combined cap 20 taken, archive sub-cap 10, 200 listed scan bound; existing single-file expectations preserved.
- [x] Failing probe tests (`tests/agent-skills.test.ts`, reuse its fake-fetch harness, add `tests/agent-skills-archive.test.ts` if clearer): tar.gz and ZIP happy paths yield one multi-file capability each; **digest verified before any parser runs** (spy proves a tampered archive is never decompressed/parsed); magic-byte format decision with mislabeled `Content-Type` accepted, HTML/JSON rejected, unknown magic → `archive_unsupported`; frontmatter name must equal index name; any unsafe/binary/bomb archive drops only that skill with exactly one content-free category (`archive_invalid`, `archive_unsafe`, `archive_binary_unsupported`, `archive_bomb`, `archive_unsupported`; success `archive_extracted`); no archive path/name/content in captured diagnostics.
- [x] Failing tests for origin/credential rules on archive URLs (same-origin `include`, cross-origin grant + `omit`, service-origin, https→http downgrade, embedded credentials), 5 s request / 10 s level deadlines aborting decompression, level budgets (640 KiB archive total, separate 256 KiB single-file total, skip over-budget archive and continue, deterministic index order), concurrency (≤ 4 downloads per level, ≤ 2 concurrent extractions across concurrently probed levels via the module-level limiter), mixed levels where one archive fails and llms.txt, single-file skills, other archives and the leaf are unaffected.
- [x] Implement: `type` in `parseIndex`/`SkillEntry`; `agent-skills.ts` dispatch to a shared fetch/verify path then archive extraction; reuse `fetching.ts` `boundedBytes` with the compressed cap; archive response acceptance helper beside `textDocument`/`jsonDocument`; the extraction semaphore; budgets as named, exported constants with comments explaining each bound (match surrounding comment density). `fitActivation`/`core.ts` should need no change; if a change is required, justify in a note.
- [x] Update `discovery`/`worker` tests only if signatures change; keep WebMCP, llms.txt behavior, no cache, no redirects.

### Slice 6 — Shared stub site, fixtures, stub demo and seed (brainstorm: Stub-service demos)

- [x] Create `tests/stub-site.ts` as the single deterministic site definition built from `skills.ts` + `archives.ts` (hierarchy root `/` and `/docs/` indexes; single-file, tar.gz and ZIP multi-file skills with `references/`, `scripts/` and text assets; `llms.txt`; rejected-skill section: bad digest, traversal, symlink, binary, bomb, collision, wrong content type, over-budget). Refactor `tests/fixture.ts` into a thin hermetic wrapper (ephemeral port, request log) with unchanged behavior for existing tests; update `e2e.test.ts` and `product-qa.ts` assertions that previously required archives to be **skipped and never requested**.
- [x] Add `scripts/stub-site.sh [start|stop]` (managed like `run.sh`: port required via `STUB_SITE_PORT`/argument, refuses 7665 and the Rook service port, loopback only, ownership record in the isolated home, prints the demo URLs). Add its entry to `scripts/README.md` and a test in the existing script lifecycle test style if one exists for the other scripts.
- [x] Extend `service/dev/seed.ts` examples with an archive-shaped multi-file demo environment (e.g. `web:skills.example.test`, text-only `scripts/`, `references/`, `assets/` files); update the seed count message in `scripts/manage.ts` and README wording; fix any service/client tests that count seeded environments. Add the **parity test** in the observer suite: seeded skill passes real `skillData` and matches what extracting the stub archive produces.
- [x] Run service and (if seed changes touch it) client tests/typecheck/build; `scripts/qa.sh` if client tests depend on seed data (requires `cd client && npx playwright install chromium`).

### Slice 7 — Browser-level checks

- [x] Extend `e2e.test.ts` (real service + loaded extension, hermetic fixture) with archive cases: a multi-file tar.gz and ZIP skill activate with every file's exact text via API and materialized on disk; tampered archive, traversal archive, symlink archive, binary archive, bomb archive and unsupported-format entries never appear while llms.txt, single-file skill and the leaf do; request log proves the digest-verified archive was fetched exactly once per level and credentials/origin rules hold.
- [x] Record whether `DecompressionStream` works inside the real MV3 service worker (this e2e is the proof) and the worker's memory/time behavior on the largest fixture.

### Checks

- [x] `cd observers/chrome && npm test && npm run typecheck && npm run build` (all pass; report counts). `cd service && npm test && npm run typecheck && npm run build`. Client checks if touched or seed-dependent.
- [x] Confirm no new runtime dependency and no manifest permission/CSP change (`git diff -- observers/chrome/package.json observers/chrome/manifest.json`), and no `eval`/`Function`/dynamic-import in `src/`.
- [x] Confirm `git status` has no staged leftovers beyond intended changes; production `~/.rook` and port 7665 untouched.

### Independent product QA (isolated; record exact commands, fixtures and observed results in `outcome.md`)

- [x] Hermetic multi-file QA: `export ROOK_HOME="$(mktemp -d /tmp/rook-archives-qa-XXXXXX)" ROOK_PORT=17672`; `scripts/run.sh`; start the stub/fixture site on its own port; run the extended `product-qa.ts` (loaded Chromium extension visits a nested leaf). Inspect through API and client: multi-file skill file list, exact `SKILL.md`, `references/…`, `scripts/…` contents, materialized files on disk, client accordion with several files expanded, ancestors/leaf placement, rejected skills absent, activation body under the limit. Review the saved screenshots yourself and note what they show. `grep -r` service logs for content and path markers must find nothing. Stop only the owned service and stub site.
- [x] Stub-demo QA: with an isolated home/port, run `scripts/stub-site.sh`, `scripts/seed.sh` and `scripts/run.sh`; visit the demo site in the extension and open the seeded and discovered environments in the client; confirm the rejected-skill section produced no skills; confirm repeat seeding is safe.
- [x] Evil Martians supplemental smoke (opt-in, `https://evilmartians.com/`, isolated home/port, loaded extension, network required): visit the site root; record how many archive skills activated, that multi-file contents are inspectable in the client, which entries were omitted as `budget_exhausted`, and a screenshot. Optionally repeat on `https://developers.cloudflare.com/` (165-file archive). Public-site failure (offline, 403, changed index) is recorded as an infrastructure result and does not fail the task. This smoke is a separate script (`tests/smoke-evilmartians.ts`), never part of `npm test` or hermetic assertions; if `product-qa.ts`'s existing `stripe.com` check is moved into it, say so in the outcome.

### Documentation (worker-owned, at completion)

- [x] Update `ARCHITECTURE/external-observers.md` (Well-known agent skills section: archive distribution, format detection, safety rules, text-only policy and exclusion, all numeric bounds, concurrency/deadline behavior, diagnostics categories, retained-omission semantics, remaining limits), `PRODUCT/environments.md` (and `overview.md`/`vocabulary.md` if wording mentions single-file only or "archives not supported"), `ARCHITECTURE/artifact-service.md`/`environment-service.md` only if they mention archives or limits, `observers/chrome/README.md`, `scripts/README.md` (stub-site and seed). Remove "archives remain future work" statements; keep the ARCHITECTURE/PRODUCT tone (terse, no MVP framing, no links into `TASKS/`).
- [x] Add a BACKLOG item for binary assets in public skill file maps (service blob support) and, if desired, for RFC redirect/cache support; remove nothing else. Keep BACKLOG concise.

### Integration and close-out

- [x] Sync current main, resolve conflicts, repeat the relevant checks above.
- [x] Write `TASKS/WIP/2026-10-14-well-known-agent-skills-archives/outcome.md` (moved to `TASKS/COMPLETE/` on completion): decisions and final constants, check results with counts, QA commands/evidence/screenshot review, Evil Martians smoke result, residual limits (text-only, bounds, no redirects/cache, over-budget omissions), honest notes on test-first red/green evidence.
- [x] Merge locally when ready (no push). Move the task card and WIP documents to `TASKS/COMPLETE/2026-10-14-well-known-agent-skills-archives/`, repair relative links, update `status`/`status_history` in the card.
- [x] Clean up the worktree safely, or report the retained path and branch if the running worker's cwd prevents removal.

## Blockers (only when truly blocked)

- None known. If a decision outside brainstorm Q1–Q8 is genuinely needed (for example fflate becoming necessary, or a bound that cannot hold real archives), escalate through the supervisor channel and update shared task state.
