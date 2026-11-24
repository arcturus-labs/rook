# Vendored WebMCP polyfill

Pinned, locally packaged copy of the standalone build from the W3C Open Source
Program's [`webmcp-polyfill`](https://github.com/w3c-oss/webmcp-polyfill). It
implements the Web Machine Learning Community Group's
[WebMCP draft](https://webmachinelearning.github.io/webmcp/): calling it
installs `document.modelContext` only when the document has none, including no
partial native implementation, and repeated calls are safe. Rook's injector
runs it unmodified in the page's main world when no `document.modelContext` is
present, before registering an injectable package's tools; see
`../../src/webmcp-polyfill-source.ts` and
[ARCHITECTURE/external-observers.md](../../../../ARCHITECTURE/external-observers.md#injectable-webmcp-packages).

- **Package:** `@w3c/webmcp-polyfill`
- **Version:** `0.2.0` (git tag `v0.2.0`, commit `aca68330c92fab07c40969ac9404133e9452712e`)
- **License:** Apache-2.0 (`LICENSE` in this directory, copied unmodified)
- **Source file:** `polyfill.js`, copied unmodified from the package's `dist/polyfill.js` (the
  package's documented standalone script-tag build, an IIFE that calls `installWebMCP()` as soon
  as it runs)
- **Fetched from:** `https://registry.npmjs.org/@w3c/webmcp-polyfill/-/webmcp-polyfill-0.2.0.tgz`
- **Integrity:** `sha512-L1ZbvOuqD4zNpmwJn5YbFwAi+7hI2duqlfdDqftZcFkEPcN/nfnFCYuxPcmvCVdw9OSjQ+EZGiwkn9OgDOo3+A==`
  (matches the npm registry's published `dist.integrity`/`dist.shasum` for this version; verified
  by recomputing both digests against the downloaded tarball)
- **Fetched:** 2026-11-24

## Why this package

The task's brainstorm named `https://github.com/w3c-oss/webmcp-polyfill` as the preferred pinned
upstream polyfill. It is maintained under the W3C Open Source Program, tracks the same draft and
`webmcp-types` the rest of Rook's WebMCP code targets, has no runtime dependencies, and ships a
standalone build meant for exactly this kind of direct injection. Its documented contract (no-op
when a context already exists, safe to call more than once, never replaces a native context) is
what Rook's fallback install needs.

## Regenerating

Rook never downloads this file at runtime; it is committed and loaded exactly like any other
extension source file. To move to a newer pinned version:

1. Download and verify a new npm tarball for `@w3c/webmcp-polyfill`, recording its version,
   license, and integrity exactly as above.
2. Replace `polyfill.js` and `LICENSE` in this directory with the new version's files, unmodified.
3. Update this file's version/commit/integrity/fetched fields.
4. From `observers/chrome`, run `npm run generate:webmcp-polyfill` to regenerate
   `src/webmcp-polyfill-source.ts` from the new `polyfill.js`.
5. Run `npm test` — `tests/webmcp-polyfill-source.test.ts` fails if the generated file and the
   vendored asset ever drift apart.
