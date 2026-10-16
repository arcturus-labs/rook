# Outcome: Hierarchical single-file well-known agent skills

Task: [well-known-agent-skills-single-file](./well-known-agent-skills-single-file.md) · [Brainstorm](./brainstorm.md) · [Todos](./todos.md)
Status: complete, merged locally to `main` (no push). Implementation commit `53ca7f9` on branch `well-known-agent-skills-single-file`, base `bf01f88`.

## What shipped

- `observers/chrome/src/discovery.ts`: shared per-level coordination over a `ProbeModule[]` registry (`llmsTxtProbe`, `agentSkillsProbe`); modules run concurrently, each failure isolated, results in registry order. WebMCP is untouched.
- `src/llms-txt.ts`: llms.txt behavior preserved, extracted.
- `src/agent-skills-index.ts`: pure v0.2.0 index parser. `src/agent-skills.ts`: fetch, raw-byte SHA-256 check, UTF-8 decode, frontmatter validation. `src/fetching.ts`: probe context, text/JSON acceptance, bounded byte reads. `src/core.ts`: `Capability` union with `{type:'skill', files}`, `fitActivation` payload trimming. `src/worker.ts`: passes service port and Chrome host-grant check to probes.
- Durable docs: `ARCHITECTURE/external-observers.md` (new "Well-known agent skills" section), `PRODUCT/environments.md`, `overview.md`, `vocabulary.md`, `observers/chrome/README.md`, manifest description. No endpoint, schema, cache, scouting service or archive support was added.

## Decisions and chosen bounds

- Exact `$schema` equality with `https://schemas.agentskills.io/discovery/0.2.0/schema.json`; unknown fields ignored; duplicate names first-wins; names validated like the service (including reserved `personal`).
- Digest: required `sha256:<64 lowercase hex>`, computed with Web Crypto over the raw response bytes before decode/BOM removal. Missing, malformed or mismatching digest drops that entry only.
- Frontmatter: no YAML dependency. A deliberately strict recognizer accepts only flat single-line key maps (quoted/plain scalars, flow collections, block scalars); anything else drops that skill so the service's YAML parser can never reject the whole activation. Frontmatter `name` must equal the index name.
- Responses: direct, non-redirected 2xx only; index must be `application/json`, artifact must be non-HTML `text/*`.
- URLs: resolved against index URL; reject non-http(s), embedded credentials, URLs over 2048 chars, https→http downgrade, and the configured Rook service origin (`http://127.0.0.1:<servicePort>`). Same-origin artifacts use credentials `include`; cross-origin requires `chrome.permissions.contains` for that origin and uses `omit`.
- Bounds (per level): 200 listed entries scanned, 20 single-file skills, 256 KiB index (`maxIndexBytes` 262144), 64 KiB per skill, 256 KiB skills total, 4 concurrent downloads, 5 s per request, 10 s level budget. Oversized or late results are dropped, never truncated.
- Activation body is capped at 1,000,000 bytes (`activationBodyLimit`): skills are dropped from the end until it fits; the report and llms.txt are never dropped. A baseline llms.txt alone over the limit keeps its pre-existing behavior (the service rejects it).
- Diagnostics: only operation/outcome categories (`attempt`, `hit`, `miss`, `archive_skipped`, `entry_rejected`, `digest_mismatch`, `artifact_rejected`, `artifact_blocked`, `oversized`, `deadline`, `budget_exhausted`, `error`). Verified no fixture content in the service logs.
- Omitted/vanished skills are retained by the service (upsert semantics); no deletion.

## Check results (2026-10-15, worktree)

- `cd observers/chrome && npm ci && npm test`: 60 tests, 60 pass, 0 fail (includes real-service + loaded-extension `e2e.test.ts` with root/project skills, tampered digest, skipped archive).
- `npm run typecheck`: pass. `npm run build`: pass.
- Service and client sources were not changed, so their suites were not rerun; the e2e test and QA below exercise the real service via `service/app.js`.

## Independent product QA (isolated)

Commands (from repo root):

```sh
export ROOK_HOME="$(mktemp -d /tmp/rook-skills-qa-XXXXXX)" ROOK_PORT=17671
scripts/run.sh
(cd observers/chrome && npx tsx tests/serve-fixture.ts > "$ROOK_HOME/fixture.log" &)   # prints fixture URL; product-qa reads the last line
cd observers/chrome && npx tsx tests/product-qa.ts
kill <fixture pid>; cd ../.. && scripts/run.sh stop
```

Result: exit 0. A Playwright Chromium with the unpacked extension visited `<fixture>/project/no-file/doc`. Asserted: active ids are the leaf, `/project/no-file`, and root (not `/project`); root has `root-skill` whose API `files['SKILL.md']` and materialized `<path>/SKILL.md` equal the served bytes, plus `llms_txt`; `project-skill` appears only on `/project/no-file`; `tampered-skill` (bad digest) and `zipped-skill` (archive) never appear; the leaf activates with no capabilities; client skill page shows frontmatter and body; diagnostics contain `digest_mismatch` x2, `archive_skipped` x2, no fixture content; `grep` of service logs for content markers found nothing. The same script also visited `https://stripe.com/` and asserted its llms.txt, so it needs network; that part is a smoke check and not hermetic. Production `~/.rook` and port 7665 were not touched; the owned instance was stopped.

Limits: headless Playwright Chromium (not branded Chrome); screenshots not visually reviewed by this worker, assertions were programmatic.

## Honest notes

- The prior worker left todo boxes unchecked and only partial history; test-first ordering of each slice was not independently reconstructable. Tests exist for parser, probe, orchestration, report trimming and e2e.
- `webmcp-discovery-before-injection` worktree had no commits beyond main, so no integration conflict.

## Residual limitations / for the archive task

- Archives are skipped by name only (`archive_skipped` diagnostic). Binary files are not supportable until the service accepts non-UTF-8 files; JSON bodies are 1 MiB.
- Hand-rolled frontmatter recognizer is conservative: valid-but-exotic YAML headers are rejected.
- No redirect or caching behavior from the RFC; direct responses only.
- Cross-origin artifacts need an existing Chrome host grant (extension has `<all_urls>`, so a user "on click" restriction would deny).
- Hands-on for archives: reuse `tests/skills.ts` builders and `tests/fixture.ts`; add an archive entry with a real digest and extend `product-qa.ts`.
