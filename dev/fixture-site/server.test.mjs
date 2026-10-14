import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFixture } from './server.mjs';

test('browsable loopback fixture publishes distinctive plain-text discovery document', async t => {
  const site = await startFixture(0);
  t.after(() => site.close());
  assert.match(site.base, /^http:\/\/127\.0\.0\.1:\d+$/);
  const page = await fetch(site.base);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(await page.text(), /Fixture API documentation/);
  const docs = await fetch(site.base + '/llms.txt');
  assert.equal(docs.status, 200);
  assert.equal(docs.redirected, false);
  assert.match(docs.headers.get('content-type'), /text\/plain/);
  const text = await docs.text();
  assert.match(text, /Version: v9\.3\.1-quokka[\s\S]*GET \/api\/quokka-status/);
  assert.match(text, /query_fixture, set_status, fail_deliberately/);
  for (const path of ['/missing', '/api/quokka-status']) assert.equal((await fetch(site.base + path)).status, 404);
});

test('static serving never leaks files outside the built bundle', async t => {
  const site = await startFixture(0);
  t.after(() => site.close());
  for (const path of ['/assets/../../server.mjs', '/server.mjs', '/package.json', '/../server.mjs', '/assets/%2e%2e/server.mjs']) {
    const response = await fetch(site.base + path);
    const body = await response.text();
    assert.doesNotMatch(body, /startFixture/, `must not leak server source for ${path}`);
  }
});
