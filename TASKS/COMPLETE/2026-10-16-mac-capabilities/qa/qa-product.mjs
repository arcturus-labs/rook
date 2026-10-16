// Run from the repository root:  node TASKS/COMPLETE/2026-10-16-mac-capabilities/qa/qa-product.mjs
// Real service + real Swift observer + real Chromium. Isolated temp home and free
// nonproduction port. Focuses real Finder and Notes (app-level only, no document
// reads), launches disposable fixture apps, never modifies an installed app.
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { sleep, until, freePort, productEnv, script, buildProbe, focus, activateApp, api, sdefFacts, renderExpected, fixtureExecutable, makeFixtureApp } from './lib.mjs';

const require = createRequire(resolve('client/package.json'));
const { chromium, expect } = require('@playwright/test');
const home = mkdtempSync(join(tmpdir(), 'rook-mac-cap-product-'));
const fixtures = mkdtempSync(join(tmpdir(), 'rook-mac-cap-fixtures-'));
const port = await freePort();
const env = productEnv(home, port);
const base = `http://127.0.0.1:${port}`;
const { list, detail } = api(base);
const probe = buildProbe(home);
const prior = focus(probe).id;
const evidence = { home, port, steps: [], cleanup: {}, fixtureDir: fixtures };
const save = () => writeFileSync(join(home, 'qa-summary.json'), JSON.stringify(evidence, null, 2));
const mark = step => { evidence.steps.push(step); save(); console.log(`PASS ${step}`); };
const types = entries => entries.map(e => e.type).sort();
const cap = (data, type, name) => data.capabilities.find(c => c.type === type && (!name || c.name === name));
const read = path => readFileSync(path, 'utf8');
const dirNames = path => readdirSync(path).sort();

// Fixture publisher artifacts. Markers are private-looking on purpose: they must never reach logs.
const guidance = 'ROOK-QA-FIXTURE-GUIDANCE\r\n# Publisher notes\r\n<script>window.fixtureExecuted = true</script> café ☃\r\n';
const skillMd = name => `---\nname: ${name}\ndescription: Fixture publisher skill ${name}\n---\n# ${name}\nRead references/guide.txt.\n`;
const sdef = (suiteName, description, include = '') => `<?xml version="1.0" encoding="UTF-8"?>
<dictionary xmlns:xi="http://www.w3.org/2001/XInclude">
${include ? `  <xi:include href="${include}" xpointer="xpointer(/dictionary/suite)"/>\n` : ''}  <suite name="${suiteName}" code="fixt" description="${description}">
    <command name="fixture secret command" code="fixtfsec"/>
    <class name="fixture secret class" code="fixc"/>
  </suite>
  <suite name="${suiteName} Undescribed" code="fixu"/>
</dictionary>
`;
const bundles = {
  guidance: { id: 'com.arcturus.rook.qa.guidance', files: {
    'Contents/Resources/Agent/agents.md': guidance,
    'Contents/Resources/Agent/skills/Bad_Name/SKILL.md': skillMd('other-name'),
  } },
  skill: { id: 'com.arcturus.rook.qa.skill', files: {
    'Contents/Resources/Agent/skills/multi-file/SKILL.md': skillMd('multi-file'),
    'Contents/Resources/Agent/skills/multi-file/references/guide.txt': 'ROOK-QA-FIXTURE-REFERENCE guide\r\n',
    'Contents/Resources/Agent/skills/multi-file/scripts/notes/run.txt': 'nested supporting file\n',
    'Contents/Resources/Agent/skills/second-skill/SKILL.md': skillMd('second-skill'),
    'Contents/Resources/Agent/agents.md': Buffer.from([0x61, 0xff, 0xfe, 0x62]),
    'Contents/Resources/Broken.sdef': '<dictionary><suite name="x"',
  } },
  full: { id: 'com.arcturus.rook.qa.full', files: {
    'Contents/Resources/Agent/agents.md': guidance,
    'Contents/Resources/Agent/skills/full-skill/SKILL.md': skillMd('full-skill'),
    'Contents/Resources/Agent/skills/full-skill/references/guide.txt': 'ROOK-QA-FIXTURE-REFERENCE full\n',
    'Contents/Resources/Full.sdef': sdef('Full Suite', 'Fixture suite description'),
    'Contents/Apps/Helper.app/Contents/Resources/Helper.sdef': sdef('Helper Suite', 'Nested helper suite', 'file://localhost/System/Library/ScriptingDefinitions/CocoaStandard.sdef'),
    'Contents/Resources/Broken.sdef': '<dictionary><suite name="x"',
  } },
  collide: { id: 'com.arcturus.rook.qa.collide', files: {
    'Contents/Resources/Agent/skills/applescript/SKILL.md': skillMd('applescript'),
    'Contents/Resources/Collide.sdef': sdef('Collide Suite', 'Must not replace authored skill'),
  } },
};

async function privateMarkersAbsent() {
  const needles = ['ROOK-QA-FIXTURE', 'fixture secret', fixtures, 'Finder.sdef', 'Notes.sdef', 'Full.sdef', 'Helper.sdef'];
  const logsDir = join(home, 'logs');
  let scanned = 0;
  for (const name of readdirSync(logsDir)) {
    const text = read(join(logsDir, name)); scanned++;
    for (const needle of needles) assert.ok(!text.includes(needle), `${name} leaks ${needle === fixtures ? 'fixture dir' : needle}`);
  }
  return scanned;
}

// Verify a generated AppleScript capability of `id` against the real SDEF files and disk.
async function verifyGenerated(id, expectedSources) {
  const entries = (await list())[id];
  const listed = entries.find(e => e.type === 'applescript');
  assert.equal(listed.name, 'applescript');
  assert.match(listed.header, /^name: applescript\ndescription: ".+"\n$/s);
  const data = await detail(id);
  const raw = cap(data, 'applescript');
  assert.equal(raw.path, listed.path);
  assert.equal(raw.files, undefined); assert.equal(raw.header, undefined);
  assert.deepEqual(raw.sources.map(s => s.path), expectedSources);
  const facts = sdefFacts(expectedSources);
  for (const source of raw.sources) {
    assert.deepEqual(source.suites, facts[source.path].suites, `suites for ${source.relative_path}`);
    assert.deepEqual(source.includes, facts[source.path].includes);
  }
  assert.deepEqual(dirNames(listed.path), ['SKILL.md']); // no dictionary copies or other files
  const disk = read(join(listed.path, 'SKILL.md'));
  assert.equal(disk, renderExpected(id, raw), 'materialized SKILL.md equals deterministic service render of API facts');
  assert.ok(disk.includes(`name: applescript\n`) && disk.includes(`(${id})`));
  for (const source of raw.sources) {
    assert.ok(disk.includes(JSON.stringify(source.path)), 'original SDEF path pointer');
    for (const suite of source.suites) assert.ok(disk.includes(`**${suite.name}**`));
  }
  assert.ok(!/<dictionary|<command|<class|<xi:include/.test(disk), 'no dictionary copy or command/class XML');
  assert.ok(!/fixture secret|\.scpt/.test(disk));
  return { listed, raw, disk };
}

async function open(page, id, expectChips) {
  await page.goto(`${base}/rook/client/`);
  const row = page.getByRole('link', { name: new RegExp(id.replaceAll('.', '\\.')) });
  await expect(row).toBeVisible({ timeout: 15000 });
  for (const chip of expectChips) await expect(page.getByText(chip, { exact: true }).first()).toBeVisible();
  return row;
}

let browser; let failed = false;
console.log(`QA evidence home: ${home}; port: ${port}; fixtures: ${fixtures}`);
try {
  script(env, 'run.sh'); script(env, 'mac-observer.sh');
  mark('actual owned service + release helper started with isolated temp home and free nonproduction port');
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // ---- Real Finder and Notes ----
  const real = {
    'com.apple.finder': { path: '/System/Library/CoreServices/Finder.app/Contents/Resources/Finder.sdef', chip: 'applescript · 1', encoded: 'Finder' },
    'com.apple.Notes': { path: '/System/Applications/Notes.app/Contents/Resources/Notes.sdef', chip: 'applescript · 1', encoded: 'Notes' },
  };
  for (const [bundleId, info] of Object.entries(real)) {
    const id = `mac:${bundleId}`;
    await activateApp(probe, bundleId);
    assert.equal(focus(probe).id, bundleId);
    await until(async () => (await list())[id]?.some(e => e.type === 'applescript'));
    assert.deepEqual(types((await list())[id]), ['applescript']);
    const { raw, listed } = await verifyGenerated(id, [info.path]);
    assert.equal(raw.sources[0].component, `${info.encoded}.app`);
    assert.equal(raw.sources[0].relative_path, 'Contents/Resources/' + info.path.split('/').pop());
    const data = await detail(id);
    assert.deepEqual(Object.keys(data.metadata), ['title']);
    assert.deepEqual(data.capabilities.map(c => c.type), ['applescript']);
    await open(page, id, [info.chip]);
    await page.getByText('Generated AppleScript skill', { exact: true }).first().click();
    await expect(page.getByText(listed.path, { exact: true }).first()).toBeVisible();
    await page.getByRole('link', { name: new RegExp(id.replaceAll('.', '\\.')) }).click();
    await page.getByRole('link', { name: /^applescript.+applescript/ }).click();
    await expect(page.getByText('Generated skill directory', { exact: true })).toBeVisible();
    await page.getByText(raw.sources[0].relative_path, { exact: true }).click();
    for (const suite of raw.sources[0].suites) await expect(page.locator('pre.file-text')).toContainText(suite.name);
    await page.screenshot({ path: join(home, `${info.encoded}-applescript-detail.png`), fullPage: true });
    mark(`real ${bundleId}: focus -> observer -> service -> disk/client; ${raw.sources[0].suites.length} suites, exact generated SKILL.md equals service render and independent SDEF facts, only SKILL.md on disk`);
  }
  assert.equal((await detail('mac:com.apple.Notes')).capabilities[0].sources[0].includes.length, 1);
  mark('Notes include reference preserved as pointer only (not resolved/copied)');

  // ---- Disposable fixture apps ----
  const exe = fixtureExecutable(fixtures);
  const apps = {};
  for (const [key, b] of Object.entries(bundles)) apps[key] = makeFixtureApp(fixtures, exe, `Fixture-${key}`, b.id, b.files);
  async function launchFixture(key) {
    execFileSync('open', [apps[key]]);
    await until(() => { try { execFileSync(probe, ['activate', bundles[key].id]); } catch { return false; } return focus(probe).id === bundles[key].id; }, 15000);
  }
  // The invoking terminal app re-takes focus; keep the fixture foreground while polling.
  const hold = key => { try { execFileSync(probe, ['activate', bundles[key].id]); } catch { /* app not ready */ } };
  const untilFixture = async (key, fn, timeout = 25000) => until(async () => { hold(key); return fn(); }, timeout);

  // guidance only: agents.md survives; invalid sibling skill dropped; no skill/applescript
  await launchFixture('guidance');
  let id = `mac:${bundles.guidance.id}`;
  await untilFixture('guidance', async () => (await list())[id]?.some(e => e.type === 'agents_md'));
  assert.deepEqual(types((await list())[id]), ['agents_md']);
  let data = await detail(id);
  assert.equal(cap(data, 'agents_md').text, guidance);
  assert.equal(readFileSync(cap(data, 'agents_md').path, 'utf8'), guidance); // CRLF byte-faithful on disk
  await open(page, id, ['agents.md · 1']);
  await page.getByRole('link', { name: new RegExp(id.replaceAll('.', '\\.')) }).click();
  await page.getByRole('link', { name: /^agents.md.+agents.md/ }).click();
  assert.equal(await page.locator('pre.doc').textContent(), guidance);
  await expect(page.locator('main script')).toHaveCount(0);
  await page.screenshot({ path: join(home, 'fixture-guidance.png'), fullPage: true });
  mark('fixture guidance-only: agents.md survives discovery->service->disk->client byte-faithfully; invalid sibling skill dropped; base presence active');

  // authored multi-file skills: invalid agents.md bytes + malformed SDEF do not suppress them
  await launchFixture('skill');
  id = `mac:${bundles.skill.id}`;
  await untilFixture('skill', async () => (await list())[id]?.some(e => e.type === 'skill'));
  const skillEntries = (await list())[id];
  assert.deepEqual(skillEntries.map(e => `${e.type}:${e.name}`).sort(), ['skill:multi-file', 'skill:second-skill']);
  data = await detail(id);
  const multi = cap(data, 'skill', 'multi-file');
  assert.deepEqual(Object.keys(multi.files).sort(), ['SKILL.md', 'references/guide.txt', 'scripts/notes/run.txt']);
  assert.equal(multi.files['references/guide.txt'], 'ROOK-QA-FIXTURE-REFERENCE guide\r\n');
  const multiPath = skillEntries.find(e => e.name === 'multi-file').path;
  for (const [rel, text] of Object.entries(multi.files)) assert.equal(read(join(multiPath, rel)), text);
  await open(page, id, ['skill · 2']);
  mark('fixture skill-only: multi-file authored skill (nested supporting files, CRLF) + second skill survive; invalid agents.md bytes and malformed SDEF dropped independently; files exact on disk');

  // everything + nested SDEFs
  await launchFixture('full');
  id = `mac:${bundles.full.id}`;
  await untilFixture('full', async () => (await list())[id]?.some(e => e.type === 'applescript'));
  assert.deepEqual(types((await list())[id]), ['agents_md', 'applescript', 'skill']);
  const sources = [join(apps.full, 'Contents/Apps/Helper.app/Contents/Resources/Helper.sdef'), join(apps.full, 'Contents/Resources/Full.sdef')].map(p => execFileSync('realpath', [p], { encoding: 'utf8' }).trim()).sort();
  const full = await verifyGenerated(id, sources);
  assert.deepEqual(full.raw.sources.map(s => s.component), ['Contents/Apps/Helper.app', 'Fixture-full.app']);
  assert.deepEqual(full.raw.sources[0].includes, ['file://localhost/System/Library/ScriptingDefinitions/CocoaStandard.sdef']);
  assert.ok(full.disk.includes('Undescribed**'), 'suite without description is listed without invented text');
  data = await detail(id);
  assert.equal(cap(data, 'agents_md').text, guidance);
  assert.deepEqual(Object.keys(cap(data, 'skill', 'full-skill').files).sort(), ['SKILL.md', 'references/guide.txt']);
  await open(page, id, ['agents.md · 1', 'skill · 1', 'applescript · 1']);
  await page.screenshot({ path: join(home, 'fixture-full-list.png'), fullPage: true });
  mark('fixture full: agents.md + multi-file skill + two SDEFs (root and nested component, include pointer, undescribed suite); broken SDEF dropped; exact generated skill on disk');

  // authored applescript skill takes precedence over generated index
  await launchFixture('collide');
  id = `mac:${bundles.collide.id}`;
  await untilFixture('collide', async () => (await list())[id]?.some(e => e.type === 'skill'));
  for (let i = 0; i < 5; i++) { hold('collide'); await sleep(1000); } // allow further rediscovery cycles
  assert.deepEqual((await list())[id].map(e => `${e.type}:${e.name}`), ['skill:applescript']);
  assert.equal(cap(await detail(id), 'skill', 'applescript').files['SKILL.md'], skillMd('applescript'));
  mark('fixture collision: authored applescript skill preserved, generated index suppressed, presence still active');

  // ---- Logs stay content free ----
  const scanned = await privateMarkersAbsent();
  mark(`service/observer logs (${scanned} files) contain no fixture markers, fixture dir or SDEF paths`);

  // ---- Restart persistence ----
  const before = {};
  for (const key of ['guidance', 'skill', 'full', 'collide']) before[key] = JSON.stringify((await detail(`mac:${bundles[key].id}`)).capabilities);
  before.finder = JSON.stringify((await detail('mac:com.apple.finder')).capabilities);
  script(env, 'mac-observer.sh', 'stop'); script(env, 'run.sh', 'stop'); script(env, 'run.sh');
  assert.deepEqual(await list(), {});
  for (const key of ['guidance', 'skill', 'full', 'collide']) assert.equal(JSON.stringify((await detail(`mac:${bundles[key].id}`)).capabilities), before[key]);
  assert.equal(JSON.stringify((await detail('mac:com.apple.finder')).capabilities), before.finder);
  assert.equal(read(join(full.listed.path, 'SKILL.md')), full.disk);
  mark('service restart without observer: empty active set; saved detail identical for Finder and every fixture; generated files persist');

  // ---- Source disappearance caveat: omitted artifacts are retained, replaced ones are updated ----
  rmSync(join(apps.full, 'Contents/Resources/Agent/agents.md'));
  rmSync(join(apps.full, 'Contents/Apps/Helper.app'), { recursive: true });
  script(env, 'mac-observer.sh');
  await launchFixture('full');
  await untilFixture('full', async () => ((await list())['mac:' + bundles.full.id] ?? []).length > 0);
  await untilFixture('full', async () => cap(await detail('mac:' + bundles.full.id), 'applescript')?.sources.length === 1);
  data = await detail('mac:' + bundles.full.id);
  assert.equal(cap(data, 'agents_md').text, guidance, 'removed agents.md remains as last saved publisher content (no implicit clearing)');
  assert.deepEqual(cap(data, 'applescript').sources.map(s => s.component), ['Fixture-full.app']);
  mark('source disappearance: deleted agents.md retained from last discovery (documented no-clearing caveat); rediscovered SDEF set replaces prior index');
  rmSync(apps.full, { recursive: true });
  assert.ok(!existsSync(apps.full));
  assert.equal(cap(await detail('mac:' + bundles.full.id), 'agents_md').text, guidance);
  mark('whole fixture bundle deleted: saved detail remains readable; no action replay');

  // ---- Empty-index caveat (direct API; observer never sends empty AppleScript) ----
  const scratch = 'mac:com.arcturus.rook.qa.scratch';
  const post = body => fetch(`${base}/rook/environments/activate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const scratchSource = { path: '/tmp/Scratch.app/Contents/Resources/Scratch.sdef', relative_path: 'Contents/Resources/Scratch.sdef', component: 'Scratch.app', suites: [{ name: 'Scratch Suite' }], includes: [] };
  assert.equal((await post({ environment_id: scratch, capabilities: [{ type: 'applescript', application_name: 'Scratch', sources: [scratchSource] }] })).status, 204);
  const scratchPath = (await list())[scratch][0].path;
  assert.ok(existsSync(join(scratchPath, 'SKILL.md')));
  assert.equal((await post({ environment_id: scratch, capabilities: [{ type: 'applescript', application_name: 'Scratch', sources: [] }] })).status, 204);
  assert.deepEqual((await list())[scratch], []);
  assert.deepEqual((await detail(scratch)).capabilities, []);
  assert.ok(!existsSync(scratchPath), 'empty explicit snapshot removes generated tree and hides capability');
  assert.equal((await post({ environment_id: scratch, capabilities: [{ type: 'applescript', application_name: 'Scratch', sources: [scratchSource] }, { type: 'applescript', application_name: 'Scratch', sources: [] }] })).status, 400);
  mark('empty-index caveat: explicit empty sources hides capability and removes generated tree; duplicate-type request rejected 400');

  // ---- Final privacy scan ----
  await privateMarkersAbsent();
  mark('final service/observer log scan clean after restart, rediscovery and caveat checks');
} catch (e) {
  failed = true; evidence.failure = String(e); save(); throw e;
} finally {
  await browser?.close();
  for (const key of Object.keys(bundles)) { try { execFileSync(probe, ['quit', bundles[key].id]); } catch { /* not running */ } }
  await sleep(1500);
  for (const name of ['mac-observer.sh', 'run.sh']) {
    try { script(env, name, 'stop'); evidence.cleanup[name] = 'stopped'; } catch (e) { evidence.cleanup[name] = String(e); }
  }
  try { execFileSync(probe, ['activate', prior]); await sleep(800); evidence.cleanup.focus = focus(probe).id === prior ? 'restored' : `not restored (${focus(probe).id})`; } catch { evidence.cleanup.focus = 'restore unavailable'; }
  try { rmSync(fixtures, { recursive: true, force: true }); evidence.cleanup.fixtures = 'removed'; } catch (e) { evidence.cleanup.fixtures = String(e); }
  save(); console.log(`QA evidence: ${join(home, 'qa-summary.json')}`);
}
assert.equal(evidence.cleanup['mac-observer.sh'], 'stopped');
assert.equal(evidence.cleanup['run.sh'], 'stopped');
assert.equal(evidence.cleanup.fixtures, 'removed');
mark('owned helper/service stopped, fixture apps quit and bundles removed');
