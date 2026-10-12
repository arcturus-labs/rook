import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Exercise the installed host, not a handwritten approximation of ExtensionAPI.
const piRoot = process.env.PI_PACKAGE_DIR ?? join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), '@earendil-works/pi-coding-agent');
const { DefaultResourceLoader, SettingsManager, SessionManager, ExtensionRunner } = await import(pathToFileURL(join(piRoot, 'dist/index.js')).href);
const { buildSystemPrompt } = await import(pathToFileURL(join(piRoot, 'dist/core/system-prompt.js')).href);
const plugin = fileURLToPath(new URL('../', import.meta.url));
const skill = fileURLToPath(new URL('../../skills/rook/SKILL.md', import.meta.url));

test('Pi directory loader discovers Rook and rebuilds structured prompt without duplication', async t => {
  const root = mkdtempSync(join(tmpdir(), 'rook-pi-load-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const previous = { ROOK_HOME: process.env.ROOK_HOME, ROOK_PORT: process.env.ROOK_PORT, LOG_LEVEL: process.env.LOG_LEVEL };
  t.after(() => { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  process.env.ROOK_HOME = join(root, 'home');
  process.env.ROOK_PORT = '17665';
  process.env.LOG_LEVEL = 'silent';
  const cwd = join(root, 'unrelated');
  mkdirSync(cwd);
  writeFileSync(join(cwd, '.env'), 'ROOK_PORT=17699\n');
  const previousCwd = process.cwd();
  process.chdir(cwd);
  t.after(() => process.chdir(previousCwd));
  const loader = new DefaultResourceLoader({
    cwd, agentDir: join(root, 'agent'), settingsManager: SettingsManager.inMemory(),
    additionalExtensionPaths: [plugin], noExtensions: true, noSkills: true,
    noPromptTemplates: true, noThemes: true, noContextFiles: true,
  });
  await loader.reload();
  const loaded = loader.getExtensions();
  assert.deepEqual(loaded.errors, []);
  assert.equal(loaded.extensions.length, 1);
  const extension = loaded.extensions[0];
  assert.equal(extension.tools.size, 0);
  assert.equal(extension.commands.size, 0);
  assert.deepEqual([...extension.handlers.keys()].sort(), ['before_agent_start', 'resources_discover']);
  const { rookInstructions } = await import('../index.ts');
  const shared = rookInstructions();
  assert.match(shared, /# Rook instructions/);
  assert.match(shared, /## Compaction retention/);
  assert.match(shared, /## Recovery by known environment ID/);
  assert.equal(shared.includes('Why this exists') || shared.includes('Why-this-exists'), false);
  assert.equal(shared.includes('Presence boundaries'), false);
  const runner = new ExtensionRunner(loaded.extensions, loaded.runtime, cwd, SessionManager.inMemory(cwd), {});
  const errors = [];
  runner.onError(error => errors.push(error));
  for (const reason of ['startup', 'reload']) {
    const resources = await runner.emitResourcesDiscover(cwd, reason);
    assert.deepEqual(resources.skillPaths.map(item => item.path), [skill]);
    loader.extendResources({ skillPaths: resources.skillPaths.map(item => ({ path: item.path, metadata: { source: 'extension', scope: 'temporary', origin: item.extensionPath } })) });
    const found = loader.getSkills();
    assert.deepEqual(found.diagnostics, []);
    assert.deepEqual(found.skills.map(item => item.name), ['rook']);
    assert.equal(resolve(found.skills[0].filePath), skill);
  }
  const baseOptions = { cwd, customPrompt: 'Keep base instructions', sections: { other: 'Keep other extension' }, skills: loader.getSkills().skills };
  let options = baseOptions;
  for (let run = 0; run < 3; run++) {
    const result = await runner.emitBeforeAgentStart('test', undefined, options);
    assert.deepEqual(result.messages, []);
    assert.equal(result.systemPromptOptions.forceSystemPrompt, undefined);
    const prompt = buildSystemPrompt(result.systemPromptOptions);
    assert.match(prompt, /Keep base instructions/);
    assert.match(prompt, /Keep other extension/);
    assert.match(prompt, /<name>rook<\/name>/);
    assert.match(prompt, /<rook>\nRook environment service base URL: http:\/\/127\.0\.0\.1:17665\n\n# Rook instructions[\s\S]*<\/rook>/);
    // The shared instruction source is injected verbatim: intro, compaction
    // retention (incl. skill/capability paths), and known-ID recovery persist.
    for (const marker of ['# Rook instructions', 'environment-aware', 'environment-capable',
      'web application (website or page)', 'native application, mobile application',
      '## Compaction retention', 'still useful to the conversation',
      'description of the environment and its capabilities and reminders (linked)',
      'paths where capabilities and reminders can be found',
      '## Recovery by known environment ID',
      'GET /rook/environments/detail?environment_id=...']) {
      assert.ok(prompt.includes(marker), `persistent section keeps: ${marker}`);
    }
    // The injected guidance is the shared source, not a Pi-specific fork.
    assert.ok(prompt.includes(shared.trim()));
    assert.equal(prompt.split('Rook environment service base URL:').length - 1, 1);
    assert.equal(prompt.includes('17699'), false);
    // Cover both a fresh run's base options and already-contributed options.
    options = run === 0 ? baseOptions : result.systemPromptOptions;
  }
  assert.deepEqual(errors, []);
  process.env.ROOK_PORT = 'invalid';
  await loader.reload();
  assert.equal(loader.getExtensions().extensions.length, 0);
  assert.match(loader.getExtensions().errors[0].error, /Invalid ROOK_PORT/);
});
