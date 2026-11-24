import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../scripts/generate-webmcp-polyfill-source.mjs';
import { WEBMCP_POLYFILL_SOURCE } from '../src/webmcp-polyfill-source.js';

const vendored = readFileSync(new URL('../vendor/webmcp-polyfill/polyfill.js', import.meta.url), 'utf8');

test('the committed generated source matches the vendored asset and the generator', () => {
  assert.equal(WEBMCP_POLYFILL_SOURCE, vendored);
  assert.equal(readFileSync(new URL('../src/webmcp-polyfill-source.ts', import.meta.url), 'utf8'), generate(vendored));
});

test('the vendored asset is never fetched at runtime: no network references in the generator or source module', () => {
  assert.doesNotMatch(readFileSync(new URL('../scripts/generate-webmcp-polyfill-source.mjs', import.meta.url), 'utf8'), /https?:\/\//);
  assert.doesNotMatch(readFileSync(new URL('../src/webmcp-polyfill-source.ts', import.meta.url), 'utf8'), /\bfetch\(|https?:\/\//);
});
