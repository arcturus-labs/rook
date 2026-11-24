# Outcome: Injectable WebMCP polyfill support

Official task: [TASKS/KANBAN/injectable-webmcp-polyfill.md](../../KANBAN/injectable-webmcp-polyfill.md)
Branch: `injectable-webmcp-polyfill`
Worktree: `<repo>/.worktrees/injectable-webmcp-polyfill`

## What changed

Injectable packages (`observers/chrome/src/injector.ts`, `src/injectable-page.ts`) now work on
ordinary Chrome pages without `--enable-features=WebMCP`. When an installation attempt finds no
`document.modelContext` of its own, it evaluates a bundled, pinned, standards-aligned WebMCP
polyfill before evaluating the package. The polyfill is never fetched at runtime (it is a
committed, locally packaged asset), never replaces a native or page-provided context (including a
partial one; this is the upstream package's own documented contract), and a document-wide marker
(`__rookWebMcpPolyfill`) keeps it from being re-evaluated once installed or failed, shared across
every package and attempt in that document. A document with no fallback available (CSP blocking
`unsafe-eval`, or the fallback itself not installing a context) behaves exactly like a page with no
WebMCP support at all (`unsupported`, same retry/backoff, same `gave_up`).

## Chosen polyfill and provenance

Researched and chose [`@w3c/webmcp-polyfill`](https://github.com/w3c-oss/webmcp-polyfill) (the
repo named in the brainstorm), maintained under the W3C Open Source Program, Apache-2.0, no
runtime dependencies, ships a standalone script-tag build meant for direct injection, and is
documented as safe to call repeatedly and never replacing an existing context (native or partial).
Pinned at `v0.2.0`; the npm tarball's sha1/sha512 were verified against the npm registry metadata.
Vendored unmodified at `observers/chrome/vendor/webmcp-polyfill/` (`polyfill.js`, `LICENSE`,
`PROVENANCE.md` — full provenance, integrity and regeneration steps there). A generator
(`scripts/generate-webmcp-polyfill-source.mjs`, `npm run generate:webmcp-polyfill`) embeds it as a
string constant in the committed `src/webmcp-polyfill-source.ts`; `tests/webmcp-polyfill-source.test.ts`
fails if the committed file ever drifts from the vendored asset or the generator, and asserts
neither contains network references.

## Threading the asset into the page

`chrome.scripting.executeScript({ func })` serializes only the function's own source text; a
module-level import or constant is not available inside it. The polyfill source is passed as a
second `args` entry (structured-cloned, not a closure) from `injector.ts` to `installPackage`, kept
self-contained like every other runtime dependency in that function.

## Changed files

- `observers/chrome/src/injectable-page.ts` — `installPackage` takes `polyfillSource`; a
  document-wide `installFallbackPolyfill()` runs before the native-context check in each attempt.
- `observers/chrome/src/injector.ts` — imports the generated constant, passes it as the second
  `executeScript` argument.
- `observers/chrome/vendor/webmcp-polyfill/` (new) — vendored asset, license, provenance.
- `observers/chrome/scripts/generate-webmcp-polyfill-source.mjs` (new) + `src/webmcp-polyfill-source.ts`
  (new, generated, committed) + `package.json` `generate:webmcp-polyfill` script.
- Tests: `tests/injectable-page.test.ts` (new fallback-install/preservation/reuse/CSP-blocked
  cases, updated harness), `tests/injector.test.ts` (updated `args` assertion),
  `tests/webmcp-polyfill-source.test.ts` (new drift guard), `tests/injectable-polyfill-e2e.test.ts`
  (new, real Chromium, native WebMCP flag disabled: install+run+reuse+navigation-reset, and
  existing-page-context preservation).
- Docs: `observers/chrome/README.md`, `ARCHITECTURE/external-observers.md#injectable-webmcp-packages`,
  `PRODUCT/environments.md#artifact-stores-and-injectable-webmcp`, `docs/rook-setup.md` (noted the
  WebMCP flag is not needed for the artifact-store check).

No edits to `webmcp-*.ts`, `worker.ts`, service, or client — those remain the parallel
`webmcp-observer-refactor` worker's scope. `manifest.json` is untouched (no new permissions/CSP
change; same `scripting`/`world: 'MAIN'` mechanism as before).

## Checks run

- `cd observers/chrome && npm run typecheck && npm run build && npm test` — 144/144 pass (includes
  the two new real-Chromium e2e tests; Chromium already present via `npx playwright install chromium`).
- `cd service && npm ci && npm run build` (dependency for the e2e tests' `buildApp`).

## Independent product QA

1. **Automated real-browser QA** (`tests/injectable-polyfill-e2e.test.ts`, included in `npm test`):
   real unpacked extension, real Chromium (`--load-extension`, no `--enable-features=WebMCP`), real
   `buildApp` service, isolated temp home/store/profile. Confirmed: no native context before
   injection; two store packages install via the one shared fallback; both tools are directly
   callable through `document.modelContext.executeTool` (not just "the install promise resolved");
   reactivation of the same document skips (fallback and both packages); a fresh navigation
   reinstalls everything; no page content/URLs leak into the worker console. A second test confirms
   a page-provided `document.modelContext` already present before injection is never replaced
   (same object, `__pageOwn` marker intact) and the package registers on it, independent of the
   live-WebMCP relay (not yet available from the parallel worker).
2. **Manual, non-automated QA journey**: isolated `ROOK_HOME`/port (`17889`), nonproduction stub
   site port (`17890`) via `scripts/run.sh` and `scripts/stub-site.sh`, a temporary `ARTIFACT_STORES`
   pointed at a throwaway package directory, and a real unpacked extension loaded into a fresh
   Chromium profile with no WebMCP flag (separate ad hoc script, not the test suite). Observed:
   `document.modelContext` absent before injection, present after; `injectable.install` console
   lines `skipped` (pre-activation retries) then `installed`; the registered tool directly callable
   from the page, returning the expected JSON-serialized result. Cleaned up afterward (stub site and
   service stopped, temp home/store removed; production `~/.rook`/port `7665` untouched throughout).
3. **Attempted using the live demo site** (`https://chimera-vocal-synth.vercel.app/`, as named in
   `docs/rook-setup.md`): the site now 308-redirects to `www.chimera.audio`, which does not match
   `demo-artifact-store/index.json`'s `match` patterns. This is a pre-existing drift between the
   documented demo and the live site's current domain, unrelated to this task's change, and out of
   this task's scope (`demo-artifact-store` content and the relay/activation plumbing it depends on
   are not owned here). Recorded as a residual risk/follow-up rather than fixed; the manual QA above
   substitutes a controlled local fixture for the same journey.

## Dependency / integration status

Full agent → service → relay → injected-polyfill discovery (the live-WebMCP relay reading a
polyfilled page's tools, as opposed to calling the page's `document.modelContext` directly as done
above) depends on `webmcp-observer-refactor`'s main-world polyfill bridge, which is not yet
available in this worktree. That end-to-end path is **not verified** here and should not be
considered complete until that bridge lands and is tested together. Everything on this task's own
side of the seam (`document.modelContext` existing and working in the page) is verified above.

## Residual risks / follow-ups

- `demo-artifact-store`'s `chimera-vocal-synth.vercel.app` match pattern is stale against the live
  site's current domain (`www.chimera.audio`); unrelated to this change, flagged for whoever owns
  that fixture/doc next.
- End-to-end relay discovery of fallback-polyfilled tools awaits the parallel worker's bridge (see
  above).
