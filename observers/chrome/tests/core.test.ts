import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { acceptablePageLoad, isSettingsChange, levels, observable, settingsFrom, desired, probeUrl, storageKeys, webId } from '../src/core.js';

test('normalizes URL and builds scheme-less IDs', () => {
  assert.deepEqual(levels('HTTPS://Example.ORG:443/project-x/doc-y/?token=secret#frag'), ['https://example.org','https://example.org/project-x','https://example.org/project-x/doc-y']);
  assert.equal(webId('https://example.org/project-x'), 'web:example.org/project-x');
  assert.equal(webId('http://127.0.0.1:8123/a'), 'web:127.0.0.1:8123/a');
  assert.equal(webId('http://example.org/project-x'), webId('https://example.org/project-x'));
  assert.deepEqual(levels('http://EXAMPLE.org:80/'), ['http://example.org']);
  assert.equal(levels('ftp://example.org'), null);
});
test('artifact-less requested sites still activate their full URLs', () => {
  for (const raw of [
    'https://example.com/',
    'https://www.linkedin.com/feed/update/urn:li:activity:7511564318681956354/',
    'https://docs.google.com/document/d/1j1E7aKM_IngPOcaPPp61nz00E2h7PJ9cBtLVhAhuikc/edit?tab=t.0',
  ]) {
    const hierarchy = levels(raw)!;
    assert.deepEqual(desired(hierarchy, new Map()).map(webId), [webId(hierarchy.at(-1)!)]);
  }
});
test('hard skips', () => {
  assert.equal(observable('chrome://settings', false, 7665), false);
  assert.equal(observable('http://127.0.0.1:7665/rook/client/', false, 7665), false);
  assert.equal(observable('https://example.org/a', true, 7665), false);
  assert.equal(observable('https://example.org/a', false, 7665), true);
});
test('only the exact service origin is excluded; loopback aliases stay observable', () => {
  assert.equal(observable('http://127.0.0.1:8123/a', false, 7665), true);
  assert.equal(observable('http://localhost:7665/a', false, 7665), true);
  assert.equal(observable('http://[::1]:7665/a', false, 7665), true);
  assert.equal(observable('https://127.0.0.1:7665/a', false, 7665), true);
  assert.equal(observable('http://127.0.0.1:7665/a', false, 7665), false);
});
test('observer settings default, validate whole seconds and enforce the alarm minimum', () => {
  assert.deepEqual(settingsFrom({}), { reactivatePeriod: 60, servicePort: 7665 });
  assert.equal(settingsFrom({ observerReactivatePeriodSeconds: 120 }).reactivatePeriod, 120);
  assert.equal(settingsFrom({ observerReactivatePeriodSeconds: 30 }).reactivatePeriod, 30);
  assert.equal(settingsFrom({ observerReactivatePeriodSeconds: 10 }).reactivatePeriod, 30);
  for (const bad of [0, -5, 1.5, Number.NaN, '60', Number.POSITIVE_INFINITY]) {
    assert.equal(settingsFrom({ observerReactivatePeriodSeconds: bad }).reactivatePeriod, 60);
  }
  assert.equal(settingsFrom({ servicePort: 17665 }).servicePort, 17665);
  assert.equal(settingsFrom({ servicePort: 0 }).servicePort, 7665);
  for (const removed of ['activationDwell', 'attentionThreshold', 'capabilityCacheTtl', 'sizeCap', 'probeTimeout', 'denylist', 'credentials']) {
    assert.equal(removed in settingsFrom({}), false);
  }
});
test('probe URL and full page plus only ancestors with hits', () => {
  const urls = levels('https://example.org/a/b')!;
  assert.equal(probeUrl(urls[1], 'llms.txt'), 'https://example.org/a/llms.txt');
  assert.deepEqual(desired(urls, new Map([[urls[0], [{ type: 'llms_txt', text: 'root' }]]])), [urls[0], urls[2]]);
});
test('settings-change detection uses storage keys so period edits reschedule the alarm', () => {
  assert.deepEqual([...storageKeys].sort(), ['observerReactivatePeriodSeconds', 'servicePort']);
  assert.equal(isSettingsChange({ observerReactivatePeriodSeconds: { newValue: 120 } }), true);
  assert.equal(isSettingsChange({ servicePort: { newValue: 17665 } }), true);
  assert.equal(isSettingsChange({ serviceUnreachable: { newValue: true } }), false);
  assert.equal(isSettingsChange({}), false);
});
test('successful non-HTML pages and cached or in-page navigation activate; failed loads do not', () => {
  const url = 'https://example.org/a';
  const load = {url, statusCode:200, contentType:'text/plain'};
  assert.equal(acceptablePageLoad(url, 'complete', load), true);
  assert.equal(acceptablePageLoad(url, 'complete', {...load, contentType:'application/pdf'}), true);
  assert.equal(acceptablePageLoad(url, 'complete', {...load, statusCode:304}), true);
  assert.equal(acceptablePageLoad(url, 'complete', undefined), true);
  assert.equal(acceptablePageLoad('https://example.org/b', 'complete', load), true);
  for (const statusCode of [0, -1, 404, 500])
    assert.equal(acceptablePageLoad(url, 'complete', {...load, statusCode}), false);
  assert.equal(acceptablePageLoad(url, 'loading', load), false);
});
