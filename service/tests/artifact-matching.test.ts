import { test } from 'node:test';
import assert from 'node:assert/strict';
import { environmentPattern, matchesEnvironment } from '../services/artifact/matching.js';

const matches = (pattern: string, id: string) => environmentPattern(pattern)!.test(id);

test('patterns are anchored to the whole environment id', () => {
  assert.equal(matches('web:example.org', 'web:example.org'), true);
  assert.equal(matches('web:example.org', 'web:example.org/docs'), false);
  assert.equal(matches('web:example.org', 'xweb:example.org'), false);
  assert.equal(matches('web:example.org/docs', 'web:example.org/docs'), true);
  assert.equal(matches('example.org', 'web:example.org'), false);
  // Case is significant: ids keep their path case.
  assert.equal(matches('web:example.org/Docs', 'web:example.org/docs'), false);
});

test('single star and question mark stay inside one segment', () => {
  assert.equal(matches('web:example.org/watch*', 'web:example.org/watch'), true);
  assert.equal(matches('web:example.org/watch*', 'web:example.org/watchlist'), true);
  assert.equal(matches('web:example.org/watch*', 'web:example.org/watch/now'), false);
  assert.equal(matches('web:*.example.org', 'web:docs.example.org'), true);
  assert.equal(matches('web:*.example.org', 'web:a.b.example.org'), true);
  assert.equal(matches('web:example.org/?', 'web:example.org/a'), true);
  assert.equal(matches('web:example.org/?', 'web:example.org/ab'), false);
  assert.equal(matches('web:example.org/*', 'web:example.org'), false);
  // Regex metacharacters in an id are literal.
  assert.equal(matches('web:example.org/a+b', 'web:example.org/a+b'), true);
  assert.equal(matches('web:example.org/a.b', 'web:example.org/axb'), false);
});

test('double star spans zero or more segments', () => {
  assert.equal(matches('a/**/b', 'a/b'), true);
  assert.equal(matches('a/**/b', 'a/x/b'), true);
  assert.equal(matches('a/**/b', 'a/x/y/b'), true);
  assert.equal(matches('a/**/b', 'a/x/y'), false);
  assert.equal(matches('web:github.com/**/main/*', 'web:github.com/org/repo/tree/main/src'), true);
  assert.equal(matches('web:github.com/**/main/*', 'web:github.com/main/src'), true);
  assert.equal(matches('web:github.com/**/main/*', 'web:github.com/main/src/deeper'), false);
  assert.equal(matches('**/doc', 'doc'), true);
  assert.equal(matches('**/doc', 'web:example.org/doc'), true);
  assert.equal(matches('**', 'web:example.org/anything'), true);
});

test('a trailing double star covers everything under a path but not the path itself', () => {
  assert.equal(matches('web:example.org/**', 'web:example.org/docs'), true);
  assert.equal(matches('web:example.org/**', 'web:example.org/docs/guide'), true);
  assert.equal(matches('web:example.org/**', 'web:example.org'), false);
  // Site plus everything under it is therefore two patterns.
  const site = ['web:example.org', 'web:example.org/**'];
  assert.equal(matchesEnvironment(site, 'web:example.org'), true);
  assert.equal(matchesEnvironment(site, 'web:example.org/a/b'), true);
  assert.equal(matchesEnvironment(site, 'web:other.org'), false);
});

test('unusable patterns are reported instead of matching anything', () => {
  for (const pattern of ['', 'a//b', '/a', 'a/', 'a/**b', 'a/b**', 'a/***', 'web:ex\u0000ample.org']) {
    assert.equal(environmentPattern(pattern), undefined, pattern);
  }
  assert.equal(matchesEnvironment(['a//b'], 'a/b'), false);
  assert.equal(matchesEnvironment([], 'a'), false);
});
