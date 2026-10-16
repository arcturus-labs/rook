// Run from the repository root:  node TASKS/COMPLETE/2026-10-16-mac-capabilities/qa/qa-nonfocus.mjs
// Non-focus product QA: real service + real headless Chromium, isolated temp home and free
// nonproduction port. No observer, no GUI apps, no focus changes, no AppleScript. Payloads follow
// the native discovery contract; SDEF-derived facts come from the real installed SDEF files
// (read-only) via an independent extractor. Native discovery itself is covered by `swift test`
// and the focus-owned pass (qa-product.mjs).
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { freePort, productEnv, script, api, sdefFacts, renderExpected } from './lib.mjs';

const require = createRequire(resolve('client/package.json'));
const { chromium, expect } = require('@playwright/test');
const home = mkdtempSync(join(tmpdir(), 'rook-mac-cap-nonfocus-'));
const port = await freePort();
const env = productEnv(home, port);
const base = `http://127.0.0.1:${port}`;
const { list, detail } = api(base);
const evidence = { home, port, steps: [], cleanup: {} };
const save = () => writeFileSync(join(home, 'qa-summary.json'), JSON.stringify(evidence, null, 2));
const mark = s => { evidence.steps.push(s); save(); console.log(`PASS ${s}`); };
const cap = (d, type, name) => d.capabilities.find(c => c.type === type && (!name || c.name === name));
const post = body => fetch(`${base}/rook/environments/activate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const idRe = id => new RegExp(id.replaceAll('.', '\\.'));

const guidance = 'ROOK-QA-NF-GUIDANCE\r\n# Publisher notes\r\n<script>window.nfExecuted = true</script> café ☃\r\n';
const skill = name => `---\nname: ${name}\ndescription: Fixture publisher skill ${name}\n---\n# ${name}\nRead references/guide.txt.\n`;
const multi = { 'SKILL.md': skill('multi-file'), 'references/guide.txt': 'ROOK-QA-NF-REFERENCE\r\n', 'scripts/notes/run.txt': 'nested supporting file\n' };
const real = {
  finder: { id: 'mac:com.apple.finder', name: 'Finder', file: '/System/Library/CoreServices/Finder.app/Contents/Resources/Finder.sdef' },
  notes: { id: 'mac:com.apple.Notes', name: 'Notes', file: '/System/Applications/Notes.app/Contents/Resources/Notes.sdef' },
};
const sourceFor = (r, facts) => ({ path: r.file, relative_path: 'Contents/Resources/' + r.file.split('/').pop(), component: `${r.name}.app`, suites: facts[r.file].suites, includes: facts[r.file].includes });
const logsClean = needles => {
  let n = 0;
  for (const f of readdirSync(join(home, 'logs'))) { const t = readFileSync(join(home, 'logs', f), 'utf8'); n++; for (const x of needles) assert.ok(!t.includes(x), `${f} leaks ${x}`); }
  return n;
};

let browser;
try {
  script(env, 'run.sh');
  mark('actual owned service started with isolated temp home and free nonproduction port (no observer, no focus)');
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const consoleErrors = []; page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  assert.deepEqual(await list(), {});

  // ---- Real SDEF facts (Finder, Notes) -> generated AppleScript skill ----
  const facts = sdefFacts([real.finder.file, real.notes.file]);
  for (const r of Object.values(real)) {
    const source = sourceFor(r, facts);
    assert.equal((await post({ environment_id: r.id, metadata: { title: r.name }, capabilities: [{ type: 'applescript', application_name: r.name, sources: [source] }] })).status, 204);
    const entry = (await list())[r.id].find(e => e.type === 'applescript');
    const raw = cap(await detail(r.id), 'applescript');
    assert.equal(raw.path, entry.path); assert.equal(raw.files, undefined);
    assert.deepEqual(readdirSync(entry.path), ['SKILL.md']);
    const disk = readFileSync(join(entry.path, 'SKILL.md'), 'utf8');
    assert.equal(disk, renderExpected(r.id, raw));
    assert.ok(disk.includes(JSON.stringify(r.file)));
    for (const s of source.suites) assert.ok(disk.includes(`**${s.name}**`));
    assert.ok(!/<dictionary|<command|<class|<xi:include/.test(disk));
    r.disk = disk; r.path = entry.path; r.header = entry.header;
    mark(`${r.name}: ${source.suites.length} suites from real SDEF; materialized SKILL.md equals service render, SDEF path pointer present, only SKILL.md on disk, no dictionary copy`);
  }
  // primer (service commit 078f04d): present in every generated skill, identical text
  for (const r of Object.values(real)) assert.match(r.disk, /## Foreground and focus/);
  const primerOf = d => d.slice(d.indexOf('## Foreground and focus'));
  assert.equal(primerOf(real.finder.disk).split('\n## ')[0], primerOf(real.notes.disk).split('\n## ')[0]);
  assert.match(real.finder.disk, /Prefer background object commands/);
  assert.match(real.finder.disk, /UI scripting is focus-sensitive/);
  mark('focus primer section present, deterministic and identical across Finder/Notes generated skills (content only; no focus behavior exercised)');
  assert.equal(cap(await detail(real.notes.id), 'applescript').sources[0].includes.length, 1);
  mark('Notes include reference preserved as pointer only');

  // ---- agents.md + multi-file authored skill through service/disk/client ----
  const fx = 'mac:com.arcturus.rook.qa.nf';
  assert.equal((await post({ environment_id: fx, metadata: { title: 'NF Fixture' }, capabilities: [{ type: 'agents_md', text: guidance }, { type: 'skill', files: multi }, { type: 'skill', files: { 'SKILL.md': skill('second-skill') } }] })).status, 204);
  const entries = (await list())[fx];
  assert.deepEqual(entries.map(e => `${e.type}:${e.name}`).sort(), ['agents_md:agents.md', 'skill:multi-file', 'skill:second-skill']);
  let data = await detail(fx);
  assert.equal(cap(data, 'agents_md').text, guidance);
  assert.equal(readFileSync(cap(data, 'agents_md').path, 'utf8'), guidance);
  assert.deepEqual(cap(data, 'skill', 'multi-file').files, multi);
  const multiPath = entries.find(e => e.name === 'multi-file').path;
  for (const [rel, text] of Object.entries(multi)) assert.equal(readFileSync(join(multiPath, rel), 'utf8'), text);
  mark('agents.md (CRLF, script-like text) and multi-file skill + sibling skill: API/detail/disk byte-exact');

  // invalid siblings at the service boundary: bad skill/guidance rejects whole request (400) and leaves saved state intact
  for (const [label, bad] of [
    ['skill name disagreement', { type: 'skill', files: { 'SKILL.md': skill('other-name'), 'x': '1' }, name: 'Bad_Name' }],
    ['guidance with NUL', { type: 'agents_md', text: 'a\u0000b' }],
    ['unsafe supporting path', { type: 'skill', files: { 'SKILL.md': skill('evil'), '../escape.txt': 'x' } }],
  ]) {
    const r = await post({ environment_id: fx, capabilities: [bad] });
    assert.equal(r.status, 400, label);
  }
  assert.deepEqual(cap(await detail(fx), 'skill', 'multi-file').files, multi);
  assert.ok(!existsSync(join(home, 'capabilities/escape.txt')));
  mark('invalid service payloads rejected 400 (name disagreement, NUL, traversal); saved artifacts unchanged. Native sibling isolation is covered by swift tests (invalidDictionariesDoNotSuppressSiblingsOrGuidance, publisherArtifactsAndInvalidSiblings)');

  // collision: authored applescript skill vs generated index rejected before persistence
  const col = 'mac:com.arcturus.rook.qa.nf.collide';
  assert.equal((await post({ environment_id: col, capabilities: [{ type: 'skill', files: { 'SKILL.md': skill('applescript') } }] })).status, 204);
  const src = sourceFor(real.finder, facts);
  assert.equal((await post({ environment_id: col, capabilities: [{ type: 'applescript', application_name: 'C', sources: [src] }] })).status, 400);
  assert.deepEqual((await list())[col].map(e => `${e.type}:${e.name}`), ['skill:applescript']);
  mark('authored applescript skill preserved; generated-index collision rejected 400 before persistence');

  // ---- Client: list chips, accordions, direct routes, plaintext safety ----
  await page.goto(`${base}/rook/client/`);
  await expect(page.getByRole('link', { name: idRe(real.finder.id) })).toBeVisible({ timeout: 15000 });
  for (const chip of ['applescript · 1', 'agents.md · 1', 'agent skill · 2']) await expect(page.getByText(chip, { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: join(home, 'list.png'), fullPage: true });
  for (const r of [real.finder, real.notes]) {
    await page.goto(`${base}/rook/client/environments/${encodeURIComponent(r.id)}/applescript`);
    await expect(page.getByText('Generated skill directory', { exact: true })).toBeVisible({ timeout: 15000 });
    await page.getByText('Contents/Resources/' + r.file.split('/').pop(), { exact: true }).click();
    for (const s of facts[r.file].suites.slice(0, 2)) await expect(page.locator('pre.file-text')).toContainText(s.name);
    await page.screenshot({ path: join(home, `${r.name}-detail.png`), fullPage: true });
  }
  await page.goto(`${base}/rook/client/environments/${encodeURIComponent(fx)}/agents.md`);
  await expect(page.locator('pre.doc')).toBeVisible({ timeout: 15000 });
  assert.equal(await page.locator('pre.doc').textContent(), guidance);
  assert.equal(await page.evaluate(() => window.nfExecuted), undefined);
  await expect(page.locator('main script')).toHaveCount(0);
  await page.screenshot({ path: join(home, 'agents-md.png'), fullPage: true });
  await page.goto(`${base}/rook/client/environments/${encodeURIComponent(fx)}/skills/multi-file`);
  await page.getByText('references/guide.txt', { exact: true }).click({ timeout: 15000 });
  await expect(page.locator('pre.file-text').filter({ hasText: 'ROOK-QA-NF-REFERENCE' })).toBeVisible();
  await page.screenshot({ path: join(home, 'multi-skill.png'), fullPage: true });
  assert.equal((await fetch(`${base}/rook/client/environments/${encodeURIComponent(fx)}/agents_md`)).status, 404);
  assert.deepEqual(consoleErrors.filter(t => !/404/.test(t)), []);
  mark('client: chips, direct-route reloads for applescript/agents.md/skill, plaintext-safe guidance (script not executed), accordions, screenshots saved; near-miss route 404');

  // ---- Logs content free ----
  const needles = ['ROOK-QA-NF', 'nested supporting file', 'Finder.sdef', 'Notes.sdef', 'Bad_Name'];
  mark(`service logs (${logsClean(needles)} files) contain no fixture markers or SDEF paths`);

  // ---- Restart / persistence / empty-index ----
  const before = {};
  for (const id of [real.finder.id, real.notes.id, fx, col]) before[id] = JSON.stringify((await detail(id)).capabilities);
  script(env, 'run.sh', 'stop'); script(env, 'run.sh');
  assert.deepEqual(await list(), {});
  for (const id of Object.keys(before)) assert.equal(JSON.stringify((await detail(id)).capabilities), before[id]);
  assert.equal(readFileSync(join(real.finder.path, 'SKILL.md'), 'utf8'), real.finder.disk);
  mark('service restart: empty active set, saved detail identical for all environments, generated files persist; no replay');

  // omitted artifacts retained, replaced ones updated (no implicit clearing)
  assert.equal((await post({ environment_id: fx, capabilities: [{ type: 'agents_md', text: 'replaced\n' }] })).status, 204);
  data = await detail(fx);
  assert.equal(cap(data, 'agents_md').text, 'replaced\n');
  assert.deepEqual(cap(data, 'skill', 'multi-file').files, multi);
  mark('re-activation replaces supplied agents.md; omitted multi-file skill retained (documented no-clearing caveat)');

  // source path disappearance: saved detail still readable; generated skill is pointer-only
  const ghost = 'mac:com.arcturus.rook.qa.nf.ghost';
  const ghostSrc = { path: '/tmp/rook-qa-nf-ghost/Ghost.app/Contents/Resources/Ghost.sdef', relative_path: 'Contents/Resources/Ghost.sdef', component: 'Ghost.app', suites: [{ name: 'Ghost Suite' }], includes: [] };
  assert.equal((await post({ environment_id: ghost, capabilities: [{ type: 'applescript', application_name: 'Ghost', sources: [ghostSrc] }] })).status, 204);
  assert.ok(!existsSync(ghostSrc.path));
  assert.ok(readFileSync(join((await list())[ghost][0].path, 'SKILL.md'), 'utf8').includes(JSON.stringify(ghostSrc.path)));
  assert.equal(cap(await detail(ghost), 'applescript').sources[0].path, ghostSrc.path);
  mark('source path absent on disk: saved detail and generated pointer remain (historical pointer caveat, nothing resolved or copied)');
  assert.equal((await post({ environment_id: ghost, capabilities: [{ type: 'applescript', application_name: 'Ghost', sources: [] }] })).status, 204);
  assert.deepEqual((await list())[ghost], []); assert.deepEqual((await detail(ghost)).capabilities, []);
  assert.equal((await post({ environment_id: ghost, capabilities: [{ type: 'applescript', application_name: 'Ghost', sources: [ghostSrc] }, { type: 'applescript', application_name: 'Ghost', sources: [] }] })).status, 400);
  mark('empty-index caveat: explicit empty sources hides capability and removes generated tree; duplicate-type request 400');
  mark(`final service log scan clean (${logsClean(needles)} files)`);
} catch (e) {
  evidence.failure = String(e); save(); throw e;
} finally {
  await browser?.close();
  try { script(env, 'run.sh', 'stop'); evidence.cleanup['run.sh'] = 'stopped'; } catch (e) { evidence.cleanup['run.sh'] = String(e); }
  save(); console.log(`QA evidence: ${join(home, 'qa-summary.json')}`);
}
assert.equal(evidence.cleanup['run.sh'], 'stopped');
mark('owned service stopped');
