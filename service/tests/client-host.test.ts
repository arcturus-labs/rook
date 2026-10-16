import { removeTestHome } from './cleanup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../app.js';

test('client deep links serve HTML; APIs and removed routes stay JSON 404; request IDs are exposed', async t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-host-'));
  const clientRoot = join(home, 'client');
  mkdirSync(join(clientRoot, 'assets'), { recursive: true });
  writeFileSync(join(clientRoot, 'index.html'), '<html>Rook client</html>');
  writeFileSync(join(clientRoot, 'assets/app.js'), 'console.info("startup")');
  const app = buildApp({ home, clientRoot, logLevel: 'silent' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  for (const url of ['/rook/client/', '/rook/client/environments', '/rook/client/environments/web%3Ahttps%3A%2F%2Fexample.test/skills/example', '/rook/client/environments/web%3Ahttps%3A%2F%2Fexample.test/llms.txt', '/rook/client/environments/web%3Ahttps%3A%2F%2Fexample.test/reminders/AGENTS.md', '/rook/client/environments/web%3Ahttps%3A%2F%2Fexample.test/metadata']) {
    const response = await app.inject(url);
    assert.equal(response.statusCode, 200);
    assert.match(response.headers['content-type']!, /text\/html/);
    assert.match(response.body, /Rook client/);
  }
  assert.equal((await app.inject('/rook/client/assets/app.js')).statusCode, 200);
  for (const url of ['/environments', '/environments/detail', '/rook/missing', '/rook/client/assets/missing.js']) {
    const response = await app.inject(url);
    assert.equal(response.statusCode, 404);
    assert.match(response.headers['content-type']!, /application\/json/);
    assert.ok(response.headers['x-request-id']);
  }
  for (const url of ['/environments/activate', '/environments/deactivate']) assert.equal((await app.inject({ method: 'POST', url, payload: {} })).statusCode, 404);
});

test('assets written after startup are served live, not only files present at boot', async t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-host-'));
  const clientRoot = join(home, 'client');
  mkdirSync(join(clientRoot, 'assets'), { recursive: true });
  writeFileSync(join(clientRoot, 'index.html'), '<html>Rook client</html>');
  writeFileSync(join(clientRoot, 'assets/app.js'), 'console.info("startup")');
  const app = buildApp({ home, clientRoot, logLevel: 'silent' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  // Fastify defers plugin registration (including fastify-static's wildcard:false
  // directory glob) until the app actually boots, which otherwise only happens
  // lazily on the first inject/listen call. Forcing ready() here first, then writing
  // the file, reproduces a long-running already-serving process whose client/dist
  // gets rebuilt underneath it (new content-hashed asset names) — the file genuinely
  // did not exist at the glob's registration time.
  await app.ready();
  writeFileSync(join(clientRoot, 'assets/app-rebuilt.js'), 'console.info("rebuilt")');
  const response = await app.inject('/rook/client/assets/app-rebuilt.js');
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /rebuilt/);
  assert.equal((await app.inject('/rook/client/assets/still-missing.js')).statusCode, 404);
});

test('native capability direct links and reloads serve only allowlisted SPA documents', async t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-native-host-'));
  const clientRoot = join(home, 'client');
  mkdirSync(clientRoot);
  const document = '<html>Rook native capability client</html>';
  writeFileSync(join(clientRoot, 'index.html'), document);
  const app = buildApp({ home, clientRoot, port: 17665, logLevel: 'silent' });
  t.after(async () => { await app.close(); removeTestHome(home); });
  for (const route of ['agents.md', 'applescript']) {
    for (const suffix of ['', '/', '?view=detail']) {
      const url = `/rook/client/environments/mac%3Acom.example.Editor/${route}${suffix}`;
      // Direct document navigation and a subsequent reload both hit the server.
      for (let request = 0; request < 2; request++) {
        const response = await app.inject({ url, headers: { accept: 'text/html', ...(request ? { 'cache-control': 'no-cache' } : {}) } });
        assert.equal(response.statusCode, 200, url);
        assert.match(response.headers['content-type']!, /text\/html/);
        assert.equal(response.body, document);
      }
    }
  }
  for (const path of ['agentsXmd', 'agents_md', 'applescript-extra', 'agents.md/extra', 'applescript/SKILL.md']) {
    const response = await app.inject(`/rook/client/environments/mac%3Acom.example.Editor/${path}`);
    assert.equal(response.statusCode, 404, path);
    assert.match(response.headers['content-type']!, /application\/json/);
    assert.equal(response.json().error.code, 'NOT_FOUND');
  }
  for (const url of ['/rook/client/assets/applescript.js', '/rook/environments/applescript']) {
    assert.equal((await app.inject(url)).statusCode, 404, url);
  }
});
