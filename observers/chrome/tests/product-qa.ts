import { webId } from '../src/core.js';
import { fixtureSkills, rejected, tarSkillFiles, zipSkillFiles } from './fixture.js';
import { strict as assert } from 'node:assert';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const home = process.env.ROOK_HOME;
const port = Number(process.env.ROOK_PORT);
if (!home || !port || port === 7665) throw new Error('Use isolated ROOK_HOME and nonproduction ROOK_PORT');
const fixture = (await readFile(join(home, 'fixture.log'), 'utf8')).trim().split('\n').at(-1)!;
const evidence = join(home, 'evidence');
await mkdir(evidence, { recursive: true });
const browser = await chromium.launchPersistentContext(join(home, 'chrome-profile'), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${fileURLToPath(new URL('../', import.meta.url))}`, `--load-extension=${fileURLToPath(new URL('../', import.meta.url))}`] });
try {
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  const diagnostics: string[] = [];
  worker.on('console', message => { if (message.type() === 'info') diagnostics.push(message.text()); });
  await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
  const page = await browser.newPage();
  const first = fixture + '/project/no-file/doc';
  const list = async () => ((await (await fetch(`http://127.0.0.1:${port}/rook/environments`)).json()) as { environment_id: string }[]).map(row => row.environment_id);
  await page.goto(first);
  await eventually(async () => (await list()).includes(webId(first)));
  const active = await list();
  assert.ok([webId(first), webId(fixture), webId(fixture) + '/project/no-file'].every(id => active.includes(id)));
  assert.ok(!active.includes(webId(fixture) + '/project'));
  // Published single-file skills attach to the level that published them, with
  // the served document verified against its index digest before activation.
  const detail = async (id: string) => (await (await fetch(`http://127.0.0.1:${port}/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).json()) as
    { capabilities: { type: string; name: string; path: string; files?: Record<string, string>; text?: string }[] };
  const root = await detail(webId(fixture));
  assert.deepEqual(root.capabilities.filter(capability => capability.type === 'skill').map(capability => capability.name), ['root-skill', 'tar-skill']);
  assert.equal(root.capabilities.find(capability => capability.name === 'root-skill')!.files!['SKILL.md'], fixtureSkills.root);
  assert.equal(await readFile(join(root.capabilities.find(capability => capability.name === 'root-skill')!.path, 'SKILL.md'), 'utf8'), fixtureSkills.root);
  assert.ok(root.capabilities.some(capability => capability.type === 'llms_txt'));
  // The multi-file archive skill: every published file exact in the API and on disk.
  const tarSkill = root.capabilities.find(capability => capability.name === 'tar-skill')!;
  assert.deepEqual(tarSkill.files, tarSkillFiles);
  for (const [path, content] of Object.entries(tarSkillFiles)) assert.equal(await readFile(join(tarSkill.path, path), 'utf8'), content, path);
  // The bad-digest entry and every hostile, binary, oversized, unsupported or mislabeled archive never become capabilities.
  for (const name of ['tampered-skill', ...Object.keys(rejected)]) assert.equal(root.capabilities.some(capability => capability.name === name), false, name);
  const project = await detail(webId(fixture) + '/project/no-file');
  assert.deepEqual(project.capabilities.filter(capability => capability.type === 'skill').map(capability => capability.name), ['project-skill', 'zip-skill']);
  assert.equal(project.capabilities.find(capability => capability.name === 'project-skill')!.files!['SKILL.md'], fixtureSkills.project);
  const zipSkill = project.capabilities.find(capability => capability.name === 'zip-skill')!;
  assert.deepEqual(zipSkill.files, zipSkillFiles);
  for (const [path, content] of Object.entries(zipSkillFiles)) assert.equal(await readFile(join(zipSkill.path, path), 'utf8'), content, path);
  // The focused leaf activates with no published artifacts of its own.
  assert.deepEqual((await detail(webId(first))).capabilities, []);
  const client = await browser.newPage();
  await client.goto(`http://127.0.0.1:${port}/rook/client/`);
  await client.screenshot({ path: join(evidence, 'client-list.png'), fullPage: true });
  const detailUrl = `http://127.0.0.1:${port}/rook/client/environments/${encodeURIComponent(webId(fixture))}`;
  await client.goto(detailUrl);
  await client.screenshot({ path: join(evidence, 'client-detail.png'), fullPage: true });
  await client.goto(detailUrl + '/metadata');
  await client.screenshot({ path: join(evidence, 'client-metadata.png'), fullPage: true });
  await client.goto(detailUrl + '/llms.txt');
  await client.screenshot({ path: join(evidence, 'client-llms.png'), fullPage: true });
  // The discovered skill is browsable like any other: header plus file accordion.
  await client.goto(detailUrl + '/skills/root-skill');
  // The file accordion's summary has no exposed button role, so this matches the client suite's own locator.
  await client.getByText('SKILL.md', { exact: true }).click();
  const skillText = await client.innerText('main');
  assert.match(skillText, /name: root-skill/);
  assert.match(skillText, /Fixture root skill body/);
  await client.screenshot({ path: join(evidence, 'client-skill.png'), fullPage: true });
  // A multi-file archive skill: expand every file in the accordion and read each one.
  await client.goto(detailUrl + '/skills/tar-skill');
  for (const path of Object.keys(tarSkillFiles)) await client.getByText(path, { exact: true }).click();
  const archiveText = await client.innerText('main');
  for (const content of Object.values(tarSkillFiles)) for (const line of content.split('\n').filter(Boolean)) assert.ok(archiveText.includes(line.trim()), line);
  await client.screenshot({ path: join(evidence, 'client-archive-skill.png'), fullPage: true });
  await client.goto(`http://127.0.0.1:${port}/rook/client/environments/${encodeURIComponent(webId(fixture) + '/project/no-file')}/skills/zip-skill`);
  for (const path of Object.keys(zipSkillFiles)) await client.getByText(path, { exact: true }).click();
  await client.screenshot({ path: join(evidence, 'client-zip-skill.png'), fullPage: true });
  await client.goto(`http://127.0.0.1:${port}/rook/client/`);
  await client.screenshot({ path: join(evidence, 'client-list-final.png'), fullPage: true });
  await writeFile(join(evidence, 'diagnostics.jsonl'), diagnostics.join('\n') + '\n');
  assert.ok(diagnostics.some(line => line.includes('"operation":"activate"') && line.includes('"requestId"')));
  assert.ok(!diagnostics.some(line => /Nested fixture page|Root fixture capability|Project fixture capability|references\/guide|scripts\/check|assets\/notes|tar-skill|zip-skill/.test(line)));
  console.log(JSON.stringify({ fixture, activeIds: await list(), evidence, diagnosticEvents: diagnostics.length }));
} finally { await browser.close(); }
async function eventually(check: () => Promise<boolean>) {
  for (let i = 0; i < 120; i++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail('Product QA expected state absent after 12 seconds');
}
