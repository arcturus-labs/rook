import { test, expect } from '@playwright/test';

const id = 'mac:com.example.Editor';
const url = `/rook/client/environments/${encodeURIComponent(id)}`;
const guidance = '# Publisher guidance\r\n<script>window.nativeExecuted = true</script>\n café ☃\n';
const source = {
  path: '/Applications/Editor.app/Contents/Apps/Helper.app/Contents/Resources/Helper.sdef',
  relative_path: 'Contents/Apps/Helper.app/Contents/Resources/Helper.sdef',
  component: 'Contents/Apps/Helper.app',
  suites: [{ name: 'Helper Suite', description: '<b>Published description</b>' }, { name: 'Standard Suite' }],
  includes: ['file:///System/Library/ScriptingDefinitions/CocoaStandard.sdef'],
};
const generatedSkill = '---\nname: applescript\n---\n\n# Editor AppleScript\n\nOpen the .sdef files below. <script>window.skillExecuted = true</script>\n';
const capabilities = [
  { type: 'agents_md', name: 'agents.md', path: '/tmp/fixture/agents.md', text: guidance },
  { type: 'applescript', name: 'applescript', path: '/tmp/fixture/applescript', application_name: 'Editor', sources: [source], files: { 'SKILL.md': generatedSkill } },
];
const detail = { environment_id: id, capabilities, reminders: [], metadata: {} };
const list = { [id]: capabilities.map(({ type, name, path }) => ({ type, name, path, ...(type === 'applescript' ? { header: 'name: applescript\ndescription: "Generated <b>index</b>"\n' } : {}) })) };

test('fixture native API: distinct chips, generated list header/path, faithful guidance and raw dictionary facts', async ({ page }) => {
  await page.route('**/rook/environments?*', route => route.fulfill({ json: list }));
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: detail }));
  await page.goto('/rook/client/');
  await expect(page.getByText('agents.md · 1')).toBeVisible();
  await expect(page.getByText('applescript · 1')).toBeVisible();
  await page.getByText('Generated AppleScript skill', { exact: true }).click();
  await expect(page.locator('.meta-block')).toHaveText('name: applescript\ndescription: "Generated <b>index</b>"\n');
  await expect(page.getByText('/tmp/fixture/applescript', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/mac-cap-client-list.png', fullPage: true });
  await page.getByRole('link', { name: /mac:com.example.Editor/ }).click();
  await page.getByRole('link', { name: /^agents.md.+agents.md.+observer supplied/ }).click();
  expect(await page.locator('pre.doc').textContent()).toBe(guidance);
  await expect(page.locator('main script')).toHaveCount(0);
  await page.screenshot({ path: '/tmp/mac-cap-client-guidance.png', fullPage: true });
  await page.goto(url);
  await page.getByRole('link', { name: /^applescript.+applescript.+observer supplied/ }).click();
  await expect(page.getByText('Generated skill directory', { exact: true })).toBeVisible();
  await expect(page.getByText('/tmp/fixture/applescript', { exact: true })).toBeVisible();
  await expect(page.getByText('Editor', { exact: true })).toBeVisible();
  await expect(page.getByText('Generated skill', { exact: true })).toBeVisible();
  await page.getByText('SKILL.md', { exact: true }).click();
  await expect(page.locator('pre.file-text').first()).toHaveText(generatedSkill);
  await expect(page.locator('main script')).toHaveCount(0);
  await page.getByText(source.relative_path, { exact: true }).click();
  const facts = page.locator('pre.file-text').last();
  await expect(facts).toContainText(source.path);
  await expect(facts).toContainText(source.component);
  await expect(facts).toContainText('Helper Suite');
  await expect(facts).toContainText('<b>Published description</b>');
  await expect(facts).toContainText(source.includes[0]);
  await expect(page.locator('main b')).toHaveCount(0);
  await expect(page.getByText('Files', { exact: true })).toHaveCount(0);
  await expect(page.getByText('SKILL.md', { exact: true })).toHaveCount(1);
  await page.screenshot({ path: '/tmp/mac-cap-client-facts.png', fullPage: true });

});

test('fixture malformed native facts and future entries degrade without content diagnostics', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  let sources: unknown = [null, 'PRIVATE_CONTENT', { relative_path: 'partial.sdef', suites: [null], includes: [null] }];
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    ...detail, capabilities: [{ ...capabilities[1], sources }, { type: 'future', name: 'gadget' }, null],
  } }));
  await page.goto(url);
  await expect(page.getByText('gadget', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /future.+gadget/ })).toHaveCount(0);
  await page.getByRole('link', { name: /^applescript.+applescript/ }).click();
  await expect(page.getByText('Source 1', { exact: true })).toBeVisible();
  await expect(page.getByText('partial.sdef', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  sources = undefined;
  await page.goto(url);
  await page.getByRole('link', { name: /^applescript.+applescript/ }).click();
  await expect(page.getByText('No scripting dictionaries')).toBeVisible();
  expect(diagnostics.join('\n')).not.toContain('PRIVATE_CONTENT');
});

test('fixture native list retains rows through outage, recovers, and preserves empty environment', async ({ page }) => {
  let failed = false;
  let empty = false;
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  await page.route('**/rook/environments?*', route => failed ? route.fulfill({ status: 503, body: 'PRIVATE_CONTENT' }) : route.fulfill({ json: empty ? { 'mac:empty': [] } : list }));
  await page.goto('/rook/client/');
  await expect(page.getByText('applescript · 1')).toBeVisible();
  failed = true;
  await expect(page.getByRole('alert')).toContainText('Cannot connect', { timeout: 7000 });
  await expect(page.getByText('applescript · 1')).toBeVisible();
  failed = false; empty = true;
  await expect(page.getByText('No capabilities')).toBeVisible({ timeout: 7000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(diagnostics.filter(line => line.includes('failure'))).toHaveLength(1);
  expect(diagnostics.filter(line => line.includes('recovery'))).toHaveLength(1);
  expect(diagnostics.join('\n')).not.toContain('PRIVATE_CONTENT');
});

test('real service contract accepts fixture publisher/native facts and client reads list/detail', async ({ page, request }) => {
  const response = await request.post('/rook/environments/activate', { data: {
    environment_id: id, capabilities: [
      { type: 'agents_md', text: guidance },
      { type: 'applescript', application_name: 'Editor', sources: [source] },
    ],
  } });
  expect(response.status()).toBe(204);
  const listResponse = await request.get('/rook/environments');
  const entries = (await listResponse.json())[id];
  expect(entries.find((entry: { type: string }) => entry.type === 'applescript').header).toContain('name: applescript');
  const detailResponse = await request.get(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`);
  const raw = (await detailResponse.json()).capabilities.find((entry: { type: string }) => entry.type === 'applescript');
  expect(raw.sources).toEqual([source]);
  expect(raw.header).toBeUndefined();
  expect(raw.files['SKILL.md']).toContain('.sdef files');
  await page.goto(url);
  await page.getByRole('link', { name: /^agents.md.+agents.md/ }).click();
  expect(await page.locator('pre.doc').textContent()).toBe(guidance);
  await page.goto(url);
  await page.getByRole('link', { name: /^applescript.+applescript/ }).click();
  await expect(page.getByText(source.relative_path, { exact: true })).toBeVisible();
});

// Server-owned SPA allowlist must recognize both browser routes. Keep this real
// HTTP regression separate from navigation tests; never mock document responses.
test('native direct links and reloads use the real service SPA fallback', async ({ page }) => {
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: detail }));
  for (const leaf of ['agents.md', 'applescript']) {
    const response = await page.goto(`${url}/${leaf}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(leaf);
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(leaf);
  }
});
