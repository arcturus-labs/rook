# Brainstorm: Archive-based well-known agent skills

Official task: [well-known-agent-skills-archives](./well-known-agent-skills-archives.md)
Task directory: `TASKS/COMPLETE/2026-10-14-well-known-agent-skills-archives/` (planned under `TASKS/WIP/`)
Execution plan: [todos.md](./todos.md)
Status: planning complete, authored by the planning worker on 2026-10-15 from the predecessor's documents/code and live archive research. The user asked to keep both tasks moving without a gate, so the orchestrator confirmed all eight recommended defaults inline on 2026-10-15 (see answered Q1–Q8 below). A later user override only edits the named constants/policies, not the slice structure.

## Initial user details (from the task card)

- Support ZIP and tar.gz multi-file skills (`type: archive`); extract inside the Chrome extension with bundled browser code (no server-side extraction, no remote executable code). Verify the raw archive SHA-256 against the index digest **before** extraction.
- Preserve SKILL.md plus scripts/references/assets, never execute anything. Reject traversal, absolute/unsafe paths, dangerous links, duplicate/case/Unicode collisions, file/directory conflicts. Bound compressed bytes, unpacked bytes, file count, ratio, deadline and concurrency.
- Resolve binary files explicitly; do not corrupt, base64-wrap, silently omit required binaries, or expand the service schema without a documented scope decision.
- Respect the 1 MiB activation limit, site permissions/credential boundaries, per-level isolation and leaf reporting. Archives extend shared discovery, not a second observer or Old Rook scouting.
- Deterministic archive safety/integrity tests plus isolated browser-to-service QA with multi-file inspection. https://evilmartians.com/ is the supplemental live smoke site only. Add stub-service demos for well-known agent skills (extend `service/dev/seed.ts` / `scripts/seed.sh`, unify with `observers/chrome/tests/fixture.ts`), hermetic fixtures stay primary.
- Worker owns test-first implementation and the final PRODUCT/ARCHITECTURE updates.

## Prior-task learnings (single-file task, merged as `53ca7f9`)

Read: task card, brainstorm, todos, outcome, and the shipped code (`src/agent-skills-index.ts`, `agent-skills.ts`, `fetching.ts`, `llms-txt.ts`, `discovery.ts`, `core.ts`, `worker.ts`; `tests/skills.ts`, `fixture.ts`, `product-qa.ts`, `e2e.test.ts`), plus `ARCHITECTURE/external-observers.md`, `PRODUCT/environments.md`, `observers/chrome/README.md`, `scripts/README.md`, `service/dev/seed.ts`, `service/services/artifact/validation.ts`.

### Contracts to carry forward unchanged

- Exact `$schema` equality with the v0.2.0 URI; unknown fields ignored; duplicate names first-wins; names validated like the service (including reserved `personal`); digest `sha256:<64 lowercase hex>` required; entries missing/malformed digest are dropped.
- Digest computed with Web Crypto over the **raw response bytes** before any decode; a mismatch drops that entry only. For archives this is the archive file bytes, **verified before any decompression or parsing**.
- Per-level isolation: modules run concurrently and are failure-isolated (`discovery.ts`); each skill entry fails alone; leaf always reports; ancestors only on hits; each level reports once after its own probes; no cancellation, cache, replay, or RFC redirect/cache behavior (direct non-redirected 2xx only, `redirect: 'manual'`).
- URL rules: resolve against the index URL; reject non-http(s), embedded credentials, >2048 chars, https→http downgrade, and Rook's own service origin (`http://127.0.0.1:<servicePort>`); same-origin fetch uses credentials `include`, cross-origin needs `chrome.permissions.contains` for that origin and uses `omit`.
- Content-free diagnostics: only operation/outcome categories through `context.log`; never remote content, paths, entry names, metadata, parser messages. Archive entry names and paths are attacker-controlled content, so they are never logged either.
- Activation body is capped at 1,000,000 bytes by `fitActivation`, which drops `skill` capabilities from the end; reports and llms.txt are never dropped. Omitted/vanished skills are retained by the service (upsert); nothing is deleted.
- The service rejects the **whole activation** if any one skill is invalid (`skillData` in `validation.ts`: root `SKILL.md`, parseable frontmatter, valid name, UTF-8 text files, safe relative paths via `relativeFile`, NFC+lowercase collision check, file/directory conflict check). So the observer must pre-validate every extracted file map to at least the service's rules and drop a bad skill itself.
- The hand-rolled `skillFrontmatterName` recognizer is deliberately strict; reuse it on the archive's `SKILL.md`. Frontmatter `name` must equal the index name.

### Current constants (single-file) and what archives change

Today (`agent-skills*.ts`): 200 listed entries scanned, 20 single-file skills taken, 256 KiB index, 64 KiB per skill, 256 KiB skills per level, 4 concurrent downloads, 5 s per request, 10 s level budget. `parseIndex` returns only `skill-md` entries and counts `archives` skipped; the e2e test and `product-qa.ts` currently **assert the archive is never requested** (`zipped.zip`, `zipped-skill`) — these assertions must be rewritten (not merely deleted) in the first slice. `parseIndex` currently accepts archives only to count and skip them; `type` must now flow through `SkillEntry`.

### Reusable test/QA pieces

- `tests/skills.ts` builders (`digestOf` over raw bytes, `skillDocument`, `skillEntry(…, type)`, `indexDocument`): extend with archive builders (below), keep digest computed independently of the code under test.
- `tests/agent-skills.test.ts` has the fake-fetch harness pattern (index + artifacts map keyed by URL) — reuse for archive probe tests.
- `tests/fixture.ts` serves hierarchy fixtures with a request log; `serve-fixture.ts` prints the base URL for `product-qa.ts`; `product-qa.ts` already asserts via the real service API and client with Playwright screenshots. `e2e.test.ts` runs real service + loaded extension in Playwright Chromium (hermetic).
- Honest gaps from the outcome: test-first ordering of the predecessor slices was not reconstructable (this plan insists on red→green evidence per slice in todos); `product-qa.ts` contains a non-hermetic `https://stripe.com/` smoke check (leave isolated as smoke, never a hermetic assertion); Chromium rather than branded Chrome; screenshots were not visually reviewed (this task's QA must have them reviewed).

## Archive research findings

### RFC archive section (cloudflare/agent-skills-discovery-rfc README, draft 0.2.0, fetched 2026-10-15)

- Clients MUST support at least `.tar.gz` and `.zip`; format SHOULD be determined from `Content-Type`, falling back to URL extension when absent/generic (`application/octet-stream`). Publishers serve `application/gzip` / `application/zip`.
- Archive contents are the skill directory itself: files at the archive root, **no wrapper directory**; MUST contain `SKILL.md` at the root; MUST NOT contain `..` or absolute paths.
- After verifying the digest, clients MUST reject traversal/absolute paths and symlinks/hard links that resolve outside the skill directory, and SHOULD enforce a total unpacked size limit. Digest is over raw archive bytes. Redirect/caching guidance is not adopted (project semantics unchanged).
- The RFC permits preserved file permissions/symlinks within the skill directory. Rook's file map has no modes or links, so this plan rejects all link entries (stricter than the RFC, which only requires rejecting escaping links) and drops permission bits; scripts are stored as text and never made executable.

### Real publisher archives (downloaded into an untrusted scratch directory, parsed read-only with Python `-I`; none extracted or executed)

- **Evil Martians** (`https://evilmartians.com/.well-known/agent-skills/index.json`, v0.2.0, 32 entries: 25 `archive`, 7 `skill-md`, interleaved; archive URLs are absolute `https://evilmartians.com/agent-skills/<name>.tar.gz`, `application/gzip`, no redirect). All 25 digests match. Sizes: 2.8 KB–143 KB gzip; 7 KB–455 KB unpacked; max 57 files (`layered-rails`); largest single file 118 KB. Tar format is GNU-style `ustar␠␠` with explicit directory entries (`assets/`, `reference/`), mtime/owner metadata, size padded to 10240-byte blocks. `SKILL.md` is at the archive root.
- **Cloudflare** (`https://developers.cloudflare.com/.well-known/agent-skills/index.json`, 18 entries: 8 archive, 10 skill-md; relative `/.well-known/agent-skills/<name>.tar.gz`, `application/gzip`). All 8 digests match. 3.4 KB–121 KB gzip; up to 165 files (`cloudflare`, 436 KB unpacked, deep `references/**` paths); POSIX `ustar\0 00` headers, **no directory entries**, zeroed owner/mtime (reproducible build). A non-browser user-agent got 403 earlier; curl/browser UA is fine (the extension uses the browser's own stack).
- Across all 33 real archives: **zero ZIPs, zero non-UTF-8 files, zero links or special entries, zero binaries**. Overall ratio ≈ 3:1. Total unpacked ≤ 456 KB, ≤ 165 files, largest file 118 KB. Real data therefore justifies a text-only, tar.gz-first implementation; ZIP is required by the RFC and the task card and is implemented from spec with synthetic fixtures only (no real-world ZIP sample was found among these two publishers).
- A single publisher can list far more bytes than one activation can carry: Evil Martians' 25 archives total ≈ 2.87 MB unpacked, over the 1 MiB request limit, so budgeting/omission semantics are not hypothetical (see bounds).

### Extraction library options for MV3 (selected here; nothing vendored yet)

Constraints verified from the repo: the extension is **plain `tsc` output** (`"build": "tsc"`, ES modules in `dist/`, manifest loads `dist/worker.js` as a module worker, no bundler, no runtime dependencies; `esbuild` exists only transitively through `tsx`). The default MV3 extension-pages CSP forbids remote scripts and `eval`; WebAssembly needs `wasm-unsafe-eval`. Bare npm specifiers cannot resolve in the unpacked extension.

| Option | Pros | Cons |
|---|---|---|
| **A. Zero dependency: `DecompressionStream('gzip'/'deflate-raw')` + small purpose-built tar and ZIP readers (recommended)** | No bundler or build change; no third-party code in a security-sensitive path; streaming decompression lets us **count real output bytes and cancel** at the cap (declared sizes can lie); works in MV3 service workers (Chrome 80+ gzip, 103+ deflate-raw) and Node 24 tests; no CSP change | We own ~250 lines of parser code that must be hardened by adversarial tests; ZIP needs a CRC-32 table (~15 lines) |
| B. `fflate` (MIT, ~8 KB, pure JS, no eval) | Mature, handles both formats, fast | Needs an ESM copy/bundle step (new build tooling or vendored file); `unzipSync`/`gunzipSync` decompress fully before our checks unless the streaming API and filters are used, and size filters trust declared sizes; still needs our own tar parser; bomb safety is weaker by default |
| C. `pako` / `jszip` / `tar-stream`, WASM zip libs | Familiar | Larger, bundler or Node-stream shims required; WASM needs a CSP relaxation; none removes the need for our own safety layer |

Decision (recommended, Q1): **Option A**. Fallback if the zero-dependency parsers prove too costly: B with one vendored, version-pinned, license-noted ESM file and a documented copy script, still gated by our streaming caps.

Verified in Node 24 (which implements the same standard as Chrome): `DecompressionStream('gzip')` accepts concatenated members, **rejects trailing garbage and truncated input** with a `TypeError`, and `deflate-raw` works. These behaviors are fine for us (corruption → drop the skill) and are pinned by tests.

### Format policy (tar.gz and ZIP)

Decide format from **magic bytes after digest verification** (`1f 8b` gzip→tar; `PK\x03\x04`/EOCD ZIP), not from `Content-Type` or the extension: the digest already proves the bytes, and magic cannot be spoofed into a different parser path. Response acceptance mirrors single-file rules but for binary: direct non-redirected 2xx; reject `text/html` and `application/json`-style documents (sign-in pages, soft 404s); accept `application/gzip`, `application/x-gzip`, `application/zip`, `application/x-zip-compressed`, `application/octet-stream`, `binary/octet-stream`. A mislabeled-but-valid archive is accepted (SHOULD, not MUST, in the RFC). Unknown magic, bare `.tar`, `.tar.zst`, `.7z`, etc. → `archive_unsupported`.

**tar (ustar family):** entries: regular files (`0`/NUL), directories (`5`), PAX extended header `x` (only `path` and `size` honored; any other key ignored), PAX global header `g` (tolerated and ignored unless it carries `path`/`size`/`linkpath`, in which case reject; `git archive` emits one for the commit id), GNU long name `L`. Reject (whole skill): hard/symbolic links, char/block/fifo/contiguous, sparse (`S`), GNU long link `K`, volume/multivolume/dump types, base-256 sizes, bad header checksum, unterminated archive, non-zero bytes after the end marker, entry size overrun, ustar `prefix`+`name` that composes an unsafe path. Directory entries are validated then dropped (the file map cannot represent empty directories). A PAX/GNU long-name record applies only to the immediately following entry.

**ZIP:** locate the End of Central Directory in the trailing window; the central directory is authoritative; local header name must equal the central name; compression method `0` (stored) or `8` (deflate) only; reject encryption (bits 0/6/13), ZIP64 markers (beyond our caps anyway), multi-disk, central-directory/EOCD inconsistencies, overlapping or out-of-range entries, entries whose summed compressed ranges exceed the archive, names not strict UTF-8, entries with Unix mode bits indicating symlink/device/FIFO (central `external attributes` when `version made by` host is Unix), and CRC-32 or size mismatch against the actual inflated output (counted while streaming, never trusting declared sizes). Directory entries (trailing `/`) validated then dropped. `__MACOSX/` and AppleDouble `._*` junk entries are **not special-cased** and fail the text/path policy unless text (Q6).

### Path and collision safety (common to both formats)

Applied to each decoded path **before** it becomes a file-map key, mirroring the service so the service can never reject a whole activation because of one archive:

- Strict UTF-8 only; `isWellFormed`; no NUL/C0/DEL, no backslash, no `:`, no leading `/`, no `./` or `..` segments, no empty segments (`a//b`), no segment ending in `.` or space, each segment ≤ 255 UTF-8 bytes; whole path ≤ 512 bytes (new Rook bound). A single leading `./` that bsdtar/GNU tar commonly emit is the only normalization allowed (strip exactly one, as the RFC's "files at root" implies); anything else unsafe → reject the skill.
- Collisions exactly as `skillData`: `normalize('NFC').toLowerCase()` duplicates reject; a file whose folded path is an ancestor directory of another folded file rejects (file/directory conflict). Exact duplicate entries reject (no last-wins overwrite, which is a classic tar smuggling vector).
- Root `SKILL.md` must exist **exactly named** (case-sensitive) at the root, with the strict frontmatter recognizer, name equal to the index name; the service's own `skillData` also validates it. No wrapper directory is stripped (RFC: files at the root); a wrapper-directory archive has no root `SKILL.md` and is rejected with `archive_invalid`.
- Any rejection drops **the whole skill**, never a partial file map: a skill missing files it references is worse than absent. Other skills, llms.txt and the leaf are unaffected.

### Archive bomb and resource bounds (proposed constants, Q3)

All enforced while streaming; declared sizes are only early-reject hints.

| Bound | Value | Notes |
|---|---|---|
| Compressed archive bytes | 512 KiB (real max 143 KB) | `boundedBytes`, declared `content-length` early reject |
| Unpacked file bytes per skill | 512 KiB (real max 456 KB) | summed regular-file sizes |
| Single file | 256 KiB (real max 118 KB) | |
| Entries (files+dirs) per archive | 256 (real max 165 files) | including skipped dirs/headers |
| Tar stream bytes after gunzip | unpacked cap + 1 KiB × entries + 1 KiB | derived, caps header padding |
| Expansion ratio | output ≤ 20 × compressed + 64 KiB, checked continuously | real ≈ 3:1; catches gzip bombs early |
| Path length | 512 bytes | |
| Archive skills attempted per level | 10; combined with single-file 20 (existing) | extras counted as `budget_exhausted`/skipped, not downloaded |
| Archive unpacked total per level | 640 KiB; single-file total stays 256 KiB | separate budgets so archives cannot starve single files; `fitActivation` stays the final 1,000,000-byte backstop |
| Concurrency | existing 4 downloads per level; **extraction/decompression limited to 2 concurrent per worker** across all levels (new module-level semaphore, holds no cache) | level pools are independent, so a global limiter bounds CPU/memory |
| Deadline | existing 5 s per request and 10 s per level, with the same `AbortSignal` cancelling decompression reads; parsing yields between entries | revisit only if Evil Martians smoke needs more |

Rationale: constants are far above everything observed (so real archives pass) but small enough that 12 concurrent levels × 2 extractors × 1 MiB cannot hurt a service worker. JSON escaping makes the 1,000,000-byte body slightly larger than file bytes, which is why `fitActivation` remains the authoritative backstop. Order when over budget: index order, whole skills only, **skip an over-budget archive and continue** so smaller later skills may still fit (deterministic; Q5). Evil Martians' root then activates roughly the first few archives that fit 640 KiB plus its single-file skills; the rest are omitted by design and logged as `budget_exhausted` — a documented limitation, not a failure.

### Binary-file policy (Q2 — decision requested, recommendation made)

Facts: the service validates `files: Record<string,string>` as UTF-8 text (`text()` = `isWellFormed`), and JSON bodies are ≤ 1 MiB; no real archive contains binaries.

**Recommended policy: text-only skills; any non-text file rejects the entire skill with `archive_binary_unsupported`.**

- A file is text iff its bytes are strict UTF-8 (`TextDecoder` with `fatal: true`; file bytes are kept exactly, with no BOM stripping, since the archive digest already covers them) **and contain no NUL**. NUL rejection is added because NUL-containing data can be valid UTF-8 yet is plainly binary and the service would store/materialize it as text.
- No base64-wrapping (it would silently corrupt resources an agent opens as files), no skipping (a skill whose `SKILL.md` references an omitted asset would mislead the agent). The skill is omitted whole and counted; this is the explicit "documented exclusion" the task card asks for.
- Service schema/API (binary or base64 file entries, size limits beyond 1 MiB) is **out of scope** and needs separate approval; capture as a BACKLOG item (`BACKLOG/artifact-service.md`: "binary assets in public skill file maps") when implementing.
- Rejected alternatives: text-only subset (partial skill) — rejected as misleading; base64-in-text — rejected as corruption; service blob support — a separate service task.

### Cross-cutting design

- **Module shape:** archives are a second distribution inside the existing `agentSkillsProbe`, not a new probe. New pure modules: `archive-tar.ts`, `archive-zip.ts` (readers over `Uint8Array`, returning `{path, bytes}[]` or throwing a typed category), `archive-files.ts` (path/collision/text/size policy, shared by both readers, mirroring `skillData`), and `archive-stream.ts` (bounded `DecompressionStream` wrapper with byte/ratio/deadline caps). `agent-skills.ts` dispatches by entry type. `SkillEntry` gains `type`. Capability stays `{type:'skill', files}` with many files; `fitActivation` already works unchanged on it.
- **Diagnostics:** extend the content-free category list with `archive_unsupported`, `archive_invalid`, `archive_unsafe` (path/link/collision), `archive_binary_unsupported`, `archive_bomb` (byte/ratio/count/entry caps), `archive_extracted` (success). Never log names, paths, counts-per-entry, or errors from parsers.
- **Execution:** extracted bytes are only decoded to strings; nothing is evaluated, `eval`/`Function`/dynamic import are not used, and a test asserts the extractor never touches the network or `chrome.*` and that a script file is stored byte-identical as text.
- **Permissions/credentials:** archive URLs follow exactly the single-file origin rules (same-origin `include`, cross-origin needs grant + `omit`, service-origin blocked, downgrade blocked). No new manifest permission or CSP change.
- **No cache / no redirects / retention semantics unchanged.** A skill whose archive vanishes or is now rejected is retained by the service from earlier upserts, same as single-file.

## Live smoke site: Evil Martians

`https://evilmartians.com/` is a real v0.2.0 index at the **root level only** (32 entries, 25 tar.gz). Used for supplemental smoke, never a hermetic assertion (network, content, digests change). Plan: a separately named script (`observers/chrome/tests/smoke-evilmartians.ts`, run by hand/QA, replacing the `stripe.com` smoke inside `product-qa.ts`'s hermetic flow with a clearly separate opt-in step) that visits the site in the loaded extension with an isolated service and records: archive skills activated at the root level (expect several with multiple files, names like `design-system`), omitted ones counted as `budget_exhausted`, a multi-file client accordion screenshot, and zero page/skill content in service logs. Failure of the public site (offline, 403, changed schema) is recorded as an infrastructure result, not a test failure. Cloudflare (`developers.cloudflare.com`) can be an optional second smoke target (165-file archive exercises the file-count bound; `cloudflare` at 165 files / 436 KB is under all caps and a good canary).

## Stub-service demos and fixture unification

Existing state: `service/dev/seed.ts` posts three direct activations through the API (documentation skill with `references/` files, a mac notes skill, an empty environment); `scripts/seed.sh` → `scripts/manage.ts seed` pushes them and refuses production home/port. `observers/chrome/tests/fixture.ts` is a hermetic HTTP site with hardcoded routes used by `e2e.test.ts` and `serve-fixture.ts`/`product-qa.ts`. The BACKLOG "testing-stub unification idea" referenced by the task card is **not present in `BACKLOG/`** (searched `GENERAL.md` and component files); this plan treats the task card's wording as the requirement.

Proposed (Q7):

1. **One shared stub-site module** (`observers/chrome/tests/stub-site.ts`, builders in `tests/skills.ts` + new `tests/archives.ts`) defining deterministic skills (single file, tar.gz multi-file with scripts/references/assets-as-text, ZIP multi-file, hierarchy levels, and negative cases: bad digest, traversal, symlink, binary, bomb, collision, wrong content type). `fixture.ts` becomes a thin hermetic wrapper over it (request log, ephemeral port) so e2e/product-QA/stub demos serve identical bytes.
2. **Stub demo server for hands-on QA/demo without network:** `scripts/stub-site.sh [start|stop]` (managed like `run.sh`: isolated port required, refuses 7665 and the service port, binds 127.0.0.1) serving the demo site: root index with one single-file and two archive skills (one tar.gz, one ZIP), a nested `/docs/` level with its own index, `llms.txt`, and a "unsafe" section with clearly named rejected skills so a demo shows what is excluded. A user opens `http://127.0.0.1:<stubport>/docs/guide` in the loaded extension and sees multi-file skills in the client.
3. **`service/dev/seed.ts` gets direct-API demo examples** of the extracted shape (`web:skills.example.test` with an archive-derived multi-file skill, e.g. `scripts/`, `references/`, text assets) so the client list/detail/accordion can be demoed even without the extension or the stub site. `scripts/README.md` and its "three examples" wording are updated; client Playwright tests that count seeded environments must be checked and updated if affected (grep `examples`/count in `client/tests/client.spec.ts` during the slice).
4. **Parity guard:** an observer unit test imports `service/dev/seed.js` examples and runs them through the real service `skillData` validator (and asserts the seed archive-shaped skill equals what extracting the stub archive yields), so seed content cannot drift from the real extraction shape.
5. Hermetic tests never depend on the stub server process; they import the module directly (fixture on port 0).

## Proposed behavior (summary)

1. Index parsing yields both `skill-md` and `archive` entries (`type` retained); counts of rejected/unsupported-type entries remain content-free.
2. For an archive entry: URL/permission/credential checks (shared with single-file) → fetch with `redirect: 'manual'` → response acceptance → bounded bytes → **raw SHA-256 vs index digest** → magic-byte format detect → bounded streaming decompression (tar.gz) or central-directory read + bounded inflate (ZIP) → path/link/collision/text/size policy → root `SKILL.md` frontmatter name == index name → `{type:'skill', files}` capability.
3. Any failure drops that skill only, with one content-free category; the level's other skills, llms.txt and leaf report are unaffected.
4. Budgeting per level as above; `fitActivation` unchanged as backstop.
5. No new endpoint, schema, permission, cache, redirect handling, or approval flow; scripts are inert text.

## Open questions (answer inline; defaults apply if unanswered)

1. **Extraction implementation (Q1):** zero-dependency `DecompressionStream` + custom tar/ZIP readers (recommended) vs vendored `fflate`.
   **Answer:** Confirmed 2026-10-15 (orchestrator, per user request to keep both tasks moving): zero-dependency readers; `fflate` is the documented fallback only.
2. **Binary files (Q2):** text-only; reject whole skill if any file is non-UTF-8 or contains NUL (recommended). Alternative: approve a separate service task for binary/blob files first.
   **Answer:** Confirmed 2026-10-15 (orchestrator, per user request to keep both tasks moving): text-only with whole-skill rejection; service blob support stays a BACKLOG item.
3. **Bounds (Q3):** 512 KiB compressed, 512 KiB unpacked, 256 KiB/file, 256 entries, 20× ratio, 10 archives / 20 skills per level, 640 KiB archive budget per level, 2 concurrent extractions, existing 5 s/10 s deadlines. Accept or adjust.
   **Answer:** Confirmed 2026-10-15 (orchestrator): accept the proposed bounds; the worker may only tighten them without asking, and must escalate to widen.
4. **Format detection (Q4):** magic bytes decide; mislabeled content-type accepted if not HTML/JSON (recommended) vs strict Content-Type-first per the RFC's SHOULD.
   **Answer:** Confirmed 2026-10-15 (orchestrator): magic bytes decide.
5. **Over-budget behavior (Q5):** index order, skip over-budget archive and continue (recommended) vs stop at the first overflow (current single-file behavior) vs smallest-first.
   **Answer:** Confirmed 2026-10-15 (orchestrator): skip and continue in index order.
6. **macOS junk in ZIPs (Q6):** strict (reject whole skill if `__MACOSX/`/`._*` appear as non-text) (recommended) vs silently skip those well-known entries.
   **Answer:** Confirmed 2026-10-15 (orchestrator): strict; no special-casing of macOS junk.
7. **Stub demo placement (Q7):** shared module under `observers/chrome/tests/` with `scripts/stub-site.sh` plus seed.ts additions (recommended) vs moving the stub site to a neutral top-level `dev/` directory.
   **Answer:** Confirmed 2026-10-15 (orchestrator): shared module under `observers/chrome/tests/` with `scripts/stub-site.sh` plus seed additions.
8. **Evil Martians smoke (Q8):** manual opt-in script, not run by `npm test`/`scripts/qa.sh` (recommended) vs also wired into an opt-in `SMOKE=1` test.
   **Answer:** Confirmed 2026-10-15 (orchestrator): manual opt-in script only.

## Acceptance criteria

1. An index with archive entries activates a multi-file skill capability (`SKILL.md` plus references/scripts/text assets, paths preserved) from tar.gz **and** ZIP, with file contents byte-identical to the archived text; verified through the real service API and materialized files.
2. Archive digest is verified against raw archive bytes **before** any decompression/parsing; tests prove a tampered archive is never parsed (spy that no parser runs) and is dropped alone.
3. Unsafe archives are rejected whole and independently, each with its own test: `..` traversal, absolute paths, backslash/drive/colon paths, symlink and hard link (inside and outside), device/FIFO, duplicate paths, case-fold and NFC/NFD collisions, file-vs-directory conflicts, missing/wrong-case root `SKILL.md`, wrapper-directory layout, name mismatch, invalid frontmatter, non-UTF-8 and NUL (binary) files, encrypted/ZIP64/multi-disk ZIP, bad CRC, bad tar checksum, truncated/trailing-garbage gzip, overlapping ZIP entries, oversized declared vs actual sizes (lying headers).
4. Bomb tests: gzip bomb and ZIP bomb are cancelled at the byte/ratio cap without full inflation (assert bounded memory/output counted), file-count bomb, many-small-entries tar, deadline abort mid-stream, concurrency bound (never more than 4 downloads per level, 2 extractions globally).
5. Per-level isolation unchanged: mixed index with good archive, bad archive, good single-file, llms.txt and a leaf — good items activate, bad ones are dropped, leaf always reports; existing 60 tests still pass.
6. Credential/origin rules for archive URLs match single-file (same-origin include; cross-origin needs grant, omit; service origin, downgrade, embedded credentials blocked), with tests.
7. Content-free logs: tests assert no archive path/name/content appears in diagnostics; service logs grep clean in QA.
8. Over-budget catalogs degrade by whole-skill omission, never truncation; activation body < 1,000,000 bytes; leaf and llms.txt never dropped.
9. Stub demo: `scripts/stub-site.sh` serves the demo site on an isolated port; seed adds the archive-shaped demo environment; a documented hands-on flow shows multi-file skills in the client; parity test links seed content to real validation.
10. Evil Martians smoke recorded in `outcome.md` (success or infrastructure failure noted); never asserted in hermetic tests.
11. `PRODUCT/` and `ARCHITECTURE/` (external-observers, environments, artifact docs if affected, `observers/chrome/README.md`, `scripts/README.md`) describe the shipped behavior, constants, binary exclusion and remaining limits; no links into `TASKS/`.

## QA plan

1. **Deterministic safety/integrity tests** (`npm test`, hermetic, no network): the matrices in criteria 2–6, written first with builders that generate adversarial archives programmatically (a tiny test-only tar/ZIP writer in `tests/archives.ts` that can emit hostile headers; real `zlib` for compression; digests computed independently via `node:crypto`). Oracle test: every accepted file map also passes the real service `skillData`.
2. **Isolated browser-to-service QA:** `ROOK_HOME=$(mktemp -d) ROOK_PORT=17671 scripts/run.sh`, stub/fixture site, loaded extension via Playwright (extend `product-qa.ts`; replace the "archive never requested" assertions): visit a nested leaf, assert the active ids, then through the API and client inspect a multi-file skill — file list, exact contents of `SKILL.md`, `references/…`, `scripts/…`, materialized files on disk (content-equal), client accordion with several files, rejected skills absent, `grep` of service logs for content/path markers finds nothing. Screenshots reviewed by the worker (record what was seen). Stop only the owned instance; never touch `~/.rook`/7665.
3. **Evil Martians smoke:** per the smoke section, after QA 2, with the isolated service.
4. **Stub-demo QA:** `scripts/stub-site.sh` + `scripts/seed.sh` under an isolated home/port; browse the demo site in the loaded extension and the seeded environment in the client; confirm the exclusions section shows rejected skills absent; run `scripts/qa.sh` (client Playwright) if seed changes affect it; record commands and results.
5. Full suites: `observers/chrome npm ci && npm test && npm run typecheck && npm run build`; `service npm ci && npm test && npm run typecheck && npm run build` (seed.ts change); `client` suites when seed counts could affect them.

## Scope boundaries

In: archive discovery in the Chrome observer, tar.gz + ZIP readers, safety/bounds, text-only policy, tests, shared stub-site/fixture, stub demo script, seed demo content, Evil Martians smoke script, PRODUCT/ARCHITECTURE/README/scripts docs.

Out: service schema/API/limit changes and binary file support; redirect/cache/ETag behavior from the RFC; v0.1 / Mintlify formats; `.tar`, `.zst`, `.7z`, nested archives; installing skills into harness directories; script execution or permission bits; approval flows; a second observer or scouting service; WebMCP changes; deletion/tombstones for vanished skills; making the live site part of `npm test`; any new manifest permission or CSP change.

## Risks and notes for the implementation worker

- Hand-written parsers are the main risk; mitigate with adversarial tests first, strict-reject on anything unrecognized, and no partial results.
- `DecompressionStream` in Chrome's service worker: confirm availability in the loaded-extension e2e (a smoke assertion in the first archive e2e slice); `deflate-raw` needs Chrome 103+.
- Do not buffer without caps: cancel the reader on the first cap breach; make the bounded stream reader and its cancellation the first slice.
- `skillData` mirrors must stay in step: the oracle test imports the real validator so drift fails loudly.
- Changing the `product-qa.ts` smoke from `stripe.com` is allowed only if recorded; do not delete useful public smoke silently.

## Agreement/readiness

Planning artifacts are complete and self-consistent. All eight questions were confirmed with the recommended defaults on 2026-10-15, so implementation is unblocked. Implementation requires a fresh orchestrator-provisioned worktree.
