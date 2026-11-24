#!/usr/bin/env node
// Regenerates src/webmcp-polyfill-source.ts from the vendored, pinned polyfill
// asset. See vendor/webmcp-polyfill/PROVENANCE.md for provenance and the
// regeneration procedure. Run from observers/chrome: `npm run generate:webmcp-polyfill`.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const vendorPath = `${root}/vendor/webmcp-polyfill/polyfill.js`;
const outPath = `${root}/src/webmcp-polyfill-source.ts`;

export function generate(vendoredSource) {
  return `// Generated from vendor/webmcp-polyfill/polyfill.js by
// scripts/generate-webmcp-polyfill-source.mjs. Do not edit by hand; see
// vendor/webmcp-polyfill/PROVENANCE.md to update the pinned version.
export const WEBMCP_POLYFILL_SOURCE = ${JSON.stringify(vendoredSource)};
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(outPath, generate(readFileSync(vendorPath, 'utf8')));
}
