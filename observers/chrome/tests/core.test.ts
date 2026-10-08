import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { acceptablePageLoad, leaveFocus, levels, observable, settingsFrom, desired, probeUrl, updatePresence, counts } from '../src/core.js';

test('normalizes URL, omits query, fragment, slash, default port and preserves path', () => {
  assert.deepEqual(levels('HTTPS://Example.ORG:443/project-x/doc-y/?token=secret#frag'), ['https://example.org','https://example.org/project-x','https://example.org/project-x/doc-y']);
  assert.deepEqual(levels('http://EXAMPLE.org:80/'), ['http://example.org']);
  assert.equal(levels('ftp://example.org'), null);
});
test('hard skips and denylist', () => {
  assert.equal(observable('chrome://settings', false, 7665, []), false);
  assert.equal(observable('http://127.0.0.1:7665/rook/client/', false, 7665, []), false);
  assert.equal(observable('https://example.org/a', true, 7665, []), false);
  assert.equal(observable('https://example.org/a', false, 7665, ['example.org']), false);
  assert.equal(observable('https://example.org/a', false, 7665, []), true);
});
test('settings clamp stored dwell and attention threshold; cache defaults to a day', () => {
  const settings = settingsFrom({ activationDwell: 99, attentionThreshold: -2 });
  assert.equal(settings.activationDwell, 30);
  assert.equal(settings.attentionThreshold, 0);
  assert.equal(settings.capabilityCacheTtl, 86400);
  assert.equal('sizeCap' in settings, false);
  assert.equal('probeTimeout' in settings, false);
});
test('probe URL and full page plus only ancestors with hits', () => {
  const urls = levels('https://example.org/a/b')!;
  assert.equal(probeUrl(urls[1], 'llms.txt'), 'https://example.org/a/llms.txt');
  assert.deepEqual(desired(urls, new Map([[urls[0], [{ type: 'llms_txt', text: 'root' }]]])), [urls[0], urls[2]]);
});
test('main-frame status and MIME gate page observation', () => {
  const load = {url:'https://example.org/a',statusCode:200,contentType:'text/html; charset=UTF-8'};
  assert.equal(acceptablePageLoad(load.url, 'complete', load), true);
  for (const other of [{...load,statusCode:404}, {...load,contentType:'application/pdf'}, {...load,url:'https://example.org/other'}])
    assert.equal(acceptablePageLoad(load.url, 'complete', other), false);
  assert.equal(acceptablePageLoad(load.url, 'loading', load), false);
  assert.equal(acceptablePageLoad(load.url, 'complete', undefined), false);
});
test('drive-by leaves immediately; long-viewed membership stays; shared ancestor survives', () => {
  const shared = 'web:https://example.org';
  let state = updatePresence({ tabs: {} }, 1, [shared, 'web:https://example.org/a']);
  state = updatePresence(state, 2, [shared, 'web:https://example.org/b']);
  state = leaveFocus(state, 1, 1000, 10000);
  assert.equal(counts(state).get(shared), 1);
  assert.equal(counts(state).get('web:https://example.org/a'), undefined);
  state = leaveFocus(state, 2, 20000, 10000);
  assert.equal(counts(state).get(shared), 1);
  assert.equal(counts(state).get('web:https://example.org/b'), 1);
});
