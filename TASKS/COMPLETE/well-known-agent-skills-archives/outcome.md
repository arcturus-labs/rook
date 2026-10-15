# Outcome: Archive-based well-known agent skills

Task: [well-known-agent-skills-archives](./well-known-agent-skills-archives.md) · [Brainstorm](./brainstorm.md) · [Todos](./todos.md)
Status: complete, merged locally to `main` (no push). Branch `well-known-agent-skills-archives`, base `100b2ca`.

## What shipped

- Archives (`type: archive`, `.tar.gz` and `.zip`) are a second distribution inside the existing `agentSkillsProbe`; no new probe, observer, dependency, manifest permission or CSP change. Extraction is bundled browser code: `DecompressionStream` plus small readers.
  - `src/archive-stream.ts` bounded gzip/deflate-raw decompression (counts real output, cancels at the cap, 20× ratio + 64 KiB), `ArchiveError` (category only) and the global extraction limiter (2 at once across levels).
  - `src/archive-tar.ts`, `src/archive-zip.ts` format readers; `src/archive-files.ts` the shared path/collision/text/size policy (mirrors the service's `skillData`); `src/archive.ts` magic-byte format choice and entry point.
  - `src/agent-skills.ts`: type dispatch, digest verified over raw archive bytes **before** any decompression/parsing, archive budgets, content-free `archive_*` outcomes. `src/agent-skills-index.ts`: `type` flows through `SkillEntry`; 10-archive sub-cap inside the 20-skill cap. `src/fetching.ts`: `archiveDocument` acceptance (refuses HTML/XHTML/JSON only).
- Shared stub site (`tests/stub-site.ts`, builders in `tests/archives.ts`) now behind `tests/fixture.ts`, `serve-fixture.ts`, `product-qa.ts`, `e2e.test.ts`; new `scripts/stub-site.sh` demo server; `service/dev/seed.ts` gains archive-shaped `web:skills.example.test` with a parity test; opt-in `tests/smoke-evilmartians.ts` (live smoke, never in `npm test`).
- One scoped extension beyond the plan, driven by live smoke (see below): the frontmatter recognizer now accepts nested block mappings and block lists of recognized scalars, and a trailing comment after a flow collection.
- Durable docs: `ARCHITECTURE/external-observers.md`, `PRODUCT/environments.md`, `overview.md`, `vocabulary.md`, `observers/chrome/README.md`, `scripts/README.md`; BACKLOG items for binary assets (`artifact-service.md`) and RFC redirect/cache (`external-observers.md`).

## Decisions and final constants

Brainstorm Q1–Q8 defaults applied unchanged: zero-dependency readers; text-only (any non-UTF-8 or NUL file rejects the whole skill, byte-exact otherwise, no BOM stripping); magic-byte format detection; skip-and-continue over-budget archives in index order; strict macOS junk (no special-casing); shared stub module + `stub-site.sh` + seed; manual smoke only. Constants: 512 KiB compressed, 512 KiB unpacked per skill, 256 KiB per file, 256 entries, 512-byte paths, 255-byte segments, ratio 20× + 64 KiB, 10 archives / 20 skills per level, 640 KiB archive total per level (single-file 256 KiB unchanged), 4 downloads per level, 2 extractions globally, 5 s per request (also aborts extraction), 10 s per level. None widened.

Format detail beyond the plan text: tar rejects links/special/sparse/base-256/bad checksum/unterminated/trailing data and ignores the ustar `prefix` field for GNU-magic headers (those bytes are not a path); a ZIP entry whose output exceeds its declared size is `archive_invalid` (a lying header), not a bomb; a declared size over any cap is `archive_bomb` before inflation.

## Check results (2026-10-15, worktree)

- `observers/chrome`: `npm test` 117 tests, 117 pass (baseline 60; real service + loaded MV3 extension e2e included); `npm run typecheck`, `npm run build` pass. `tsconfig` lib raised to ES2024 for `String.prototype.isWellFormed` (no runtime/manifest change).
- `service`: `npm test` 55 pass (includes the new `stub-site-script.test.ts` and the updated four-environment seed expectations in `scripts.test.ts`); typecheck (including `scripts/`) and build pass.
- `scripts/qa.sh` (client Playwright against isolated real service, seeded with the new example): 16 passed.
- No change to `observers/chrome/package.json`, lockfile or `manifest.json`; no `eval`/`Function`/dynamic import in `src/` (asserted by a test).
- New test files: `archive-stream`, `archive-files` (with randomized oracle against the service validator), `archive-tar`, `archive-zip`, `agent-skills-archive`, `frontmatter-blocks` (randomized differential against the service YAML validator), `stub-site`; updated `agent-skills`, `agent-skills-index`, `e2e`.
- Not mocked-as-proof: `DecompressionStream('gzip')` and `('deflate-raw')` work in the real MV3 service worker (e2e activates a tar.gz and a ZIP skill with exact on-disk files in ~2 s total).

## Test-first honesty

Slices 1–5 were written test-first with a recorded red run each (module-not-found for the new files; `parseIndex`/`agent-skills` export errors for slice 5; the nested-frontmatter test failed on the first `accepted` case before the recognizer was extended). The stub-site test, the seed parity test and the e2e/product-QA rewrites were written alongside or after their implementation, so those have no independent red run. Several first-draft test expectations were wrong rather than the code (documented in-session): a mid-name space case, tar overrun size over the file cap, a ZIP stored-size lie over the ratio cap, and a weak LCG filler that compressed too well.

## Independent product QA (isolated; production `~/.rook` and 7665 untouched)

Hermetic: `ROOK_HOME=$(mktemp -d /tmp/rook-archives-qa-XXXXXX) ROOK_PORT=17672 scripts/run.sh`; `tsx tests/serve-fixture.ts` (stub site); `npx tsx tests/product-qa.ts` → exit 0. A loaded Chromium extension visited `<stub>/project/no-file/doc`; asserted active ids, root skills `root-skill` + `tar-skill`, project skills `project-skill` + `zip-skill`, every archived file exact in the API **and** materialized on disk, tampered skill and all seven hostile archives absent, leaf with no capabilities, diagnostics containing `archive_extracted` ×2, `archive_unsafe` ×3, `archive_binary_unsupported`, `archive_bomb`, `archive_unsupported`, `artifact_rejected`, `digest_mismatch` and none of the fixture paths/names/content. `grep -r` of `logs/` for file names, paths and content markers found nothing. Screenshots viewed: the client environment page lists `llms.txt`, `root-skill` and `tar-skill`; the `tar-skill` page shows the frontmatter header and four expanded accordions (`SKILL.md`, `references/guide.md`, `scripts/check.sh`, `assets/notes.txt`) with the exact text (including the inert script and the accented ✓); the `zip-skill` page shows its three files expanded. Stopped only the owned service and fixture.

Stub demo: `ROOK_HOME=$(mktemp -d …) ROOK_PORT=17675 STUB_SITE_PORT=17676` with `scripts/run.sh`, `scripts/stub-site.sh`, `scripts/seed.sh` (twice, repeat-safe). The extension on `<stub>/docs/guide` activated the root (`llms.txt`, `root-skill`, 4-file `tar-skill`), `/docs` (`llms.txt`, 2-file `docs-guide`) and the empty leaf; the excluded-skills section produced nothing; the client list also showed the seeded `web:skills.example.test` with two agent skills (viewed).

## Evil Martians / Cloudflare supplemental smoke (live, 2026-10-15)

`tests/smoke-evilmartians.ts https://evilmartians.com/ https://developers.cloudflare.com/` against an isolated service. **First run exposed a real limit:** only 2 of 10 Evil Martians archives activated; 8 were `archive_invalid` because the predecessor's strict frontmatter recognizer rejected nested `metadata:` maps and block-list `allowed-tools:` (the service's YAML accepts them). I downloaded all 33 real archives (25 Evil Martians + 8 Cloudflare, into an isolated scratch directory, parsed read-only) and ran the real readers against them: before the fix 21 passed, 12 failed on frontmatter only; after extending the recognizer (guarded by a randomized differential test against the service validator: whatever it recognizes, the service accepts with the same name) all 33 pass. Second run: Evil Martians activated 12 skills (5 multi-file, e.g. `design-system` 31 files, `sb-audit` 15) plus `llms.txt`; Cloudflare 17 skills (7 multi-file, including the 165-file `cloudflare`) plus `llms.txt`; the remainder were omitted by the 10-archive and 640 KiB bounds (`budget_exhausted`), which is by design. A screenshot of the 31-file `design-system` accordion was viewed. Service logs held no site content. The old `stripe.com` check was removed from `product-qa.ts` (it is non-hermetic); pass it to the smoke script (`tests/smoke-evilmartians.ts https://stripe.com/`) if wanted.

## Residual limits and risks

- Text-only: archives with any binary file (images, fonts) are dropped whole; service blob support is in BACKLOG.
- Over-budget catalogs are partial by design (Evil Martians publishes ≈2.9 MB unpacked; a level takes the first archives that fit 640 KiB). No continuation or paging.
- The frontmatter recognizer is still conservative (list items that are maps, anchors, tags, etc. drop the skill), and its nested-block extension is guarded by a randomized differential test, not a proof.
- Hand-written tar/ZIP readers are hardened by adversarial tests but are new parsing code in a security-sensitive path; ZIP is implemented from spec and tested with synthetic archives only (no real ZIP sample from either publisher).
- Concurrency of two global extractions is verified by a limiter unit test and a source assertion that the probe uses it, not by an end-to-end peak measurement.
- Headless Playwright Chromium, not branded Chrome. No RFC redirect/cache behavior (BACKLOG).
