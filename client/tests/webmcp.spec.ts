import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const run = (...args: string[]) => execFileSync(resolve('../scripts/run.sh'), args, { env: process.env, timeout: 90000 });
// Presence is a window over persisted activation times, so restarting alone keeps rows.
// Restarting with a one-second window leaves every environment behind without deleting data.
const runWithShortWindow = () => execFileSync(resolve('../scripts/run.sh'), [], { env: { ...process.env, ENVIRONMENT_ACTIVATION_TTL_SECONDS: '1' }, timeout: 90000 });
const seed = () => execFileSync(resolve('../scripts/seed.sh'), [], { env: process.env, timeout: 20000 });

// Client section-2 regressions: the webmcp bundle must render safely in list/detail
// views without changing existing views when it is absent. Written before the client
// change; expected to FAIL against the pre-webmcp client.
const envId = 'web:webmcp.example.test/page';
const envUrl = `/rook/client/environments/${encodeURIComponent(envId)}`;
const tools = [
  { name: 'find_items', description: 'Find items <b>café</b> ☃ "quoted"', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'set_status', description: 'Change the visible status.' },
];
const ordinarySkill = { type: 'skill', name: 'webmcp', path: '/tmp/seed/capabilities/skill-webmcp', files: { 'SKILL.md': '---\nname: webmcp\ndescription: Ordinary collision skill\n---\nOrdinary body.' } };
const bundleEntry = (extra: Record<string, unknown> = {}) => ({ type: 'webmcp', name: 'webmcp', path: '/tmp/seed/capabilities/bundle/.webmcp', tools, ...extra });
const listPayload = [{ environment_id: envId, last_activated_at: 1760000000000, capabilities: [
  { type: 'skill', name: 'webmcp', path: ordinarySkill.path, header: 'name: webmcp' },
  { type: 'webmcp', name: 'webmcp', path: '/tmp/seed/capabilities/bundle/.webmcp', header: 'name: "webmcp"' },
] }];
const detailPayload = { environment_id: envId, capabilities: [ordinarySkill, bundleEntry()], reminders: [], metadata: {} };

test('mocked webmcp bundle renders in list, environment, and tool views without harming the ordinary skill', async ({ page }) => {
  await page.route('**/rook/environments', route => route.fulfill({ json: listPayload }));
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: detailPayload }));
  await page.goto('/rook/client/');
  await expect(page.getByText('webmcp · 1').first()).toBeVisible();
  await page.getByRole('link', { name: /webmcp.+webmcp/ }).first().click();
  await expect(page.getByRole('link', { name: /agent skill.+webmcp.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ })).toBeVisible();
  await page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ }).click();
  await expect(page).toHaveURL(new RegExp('/webmcp$'));
  await expect(page.getByRole('button', { name: 'Copy path' })).toBeVisible();
  await page.getByText('find_items', { exact: true }).click();
  // Reuse skill accordion styling: one custom disclosure marker, not two.
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('display', 'flex');
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('list-style-type', 'none');
  await expect(page.getByText('café', { exact: false })).toBeVisible();
  await expect(page.getByText('set_status', { exact: true })).toBeVisible();
  // Markup inside tool definitions stays plaintext, never elements.
  await expect(page.locator('b')).toHaveCount(0);
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  // An ordinary skill named webmcp keeps its own skill page.
  await page.goto(`${envUrl}/skills/webmcp`);
  await page.getByText('SKILL.md', { exact: true }).click();
  await expect(page.getByText('Ordinary body.', { exact: false })).toBeVisible();
});

test('mocked webmcp edges: empty/missing tools, missing schemas, unnamed and non-object tools, unknown types', async ({ page }) => {
  const edgeId = 'web:webmcp-edge.example.test';
  const edgeUrl = `/rook/client/environments/${encodeURIComponent(edgeId)}`;
  await page.route('**/rook/environments', route => route.fulfill({ json: [{ environment_id: edgeId, last_activated_at: 1760000000000, capabilities: [{ type: 'webmcp', name: 'webmcp', path: '/tmp/edge/.webmcp' }] }] }));
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    environment_id: edgeId,
    capabilities: [
      { type: 'webmcp', name: 'webmcp', path: '/tmp/edge/empty/.webmcp', tools: [] },
      { type: 'future_widget', name: 'gadget', path: '/tmp/edge/gadget' },
      'stray-entry',
    ],
    reminders: [], metadata: {},
  } }));
  await page.goto('/rook/client/');
  await expect(page.getByText('webmcp · 1').first()).toBeVisible();
  await page.getByRole('link', { name: new RegExp(edgeId.replace(/[.:/]/g, '.')) }).first().click();
  await expect(page.getByText('Capabilities', { exact: true })).toBeVisible();
  // Unknown future types keep their own label as a non-link row and never crash the view.
  await expect(page.getByText('future_widget', { exact: true })).toBeVisible();
  await expect(page.getByText('gadget', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /future_widget.+gadget/ })).toHaveCount(0);
  await page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ }).click();
  await expect(page).toHaveURL(new RegExp('/webmcp$'));
  await expect(page.getByText('No tools')).toBeVisible();
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  await page.goto(edgeUrl);
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    environment_id: edgeId,
    capabilities: [{ type: 'webmcp', name: 'webmcp', path: '/tmp/edge/notools/.webmcp', tools: [{ description: 'missing name' }, 'stray-tool', { name: 'noschema', description: 'No schema here ☃' }] }],
    reminders: [], metadata: {},
  } }));
  await page.reload();
  await page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ }).click();
  await expect(page.getByText('tool 1', { exact: true })).toBeVisible();
  await expect(page.getByText('tool 2', { exact: true })).toBeVisible();
  await expect(page.getByText('noschema', { exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  // A bundle without a tools field renders instead of crashing.
  await page.goto(edgeUrl);
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    environment_id: edgeId, capabilities: [{ type: 'webmcp', name: 'webmcp', path: '/tmp/edge/missing/.webmcp' }], reminders: [], metadata: {},
  } }));
  await page.reload();
  await page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ }).click();
  await expect(page.getByText('No tools')).toBeVisible();
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});

test('mocked absence of webmcp leaves existing views without webmcp surfaces', async ({ page }) => {
  const plainId = 'web:plain.example.test';
  await page.route('**/rook/environments', route => route.fulfill({ json: [{ environment_id: plainId, last_activated_at: 1760000000000, capabilities: [{ type: 'skill', name: 'notes', path: '/tmp/plain/notes' }] }] }));
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    environment_id: plainId,
    capabilities: [{ type: 'skill', name: 'notes', path: '/tmp/plain/notes', files: { 'SKILL.md': '---\nname: notes\ndescription: Notes\n---\nBody.' } }],
    reminders: [], metadata: {},
  } }));
  await page.goto('/rook/client/');
  await expect(page.getByRole('link', { name: new RegExp(plainId.replace(/[.:/]/g, '.')) }).first()).toBeVisible();
  await expect(page.getByText('webmcp', { exact: false })).toHaveCount(0);
  await page.getByRole('link', { name: new RegExp(plainId.replace(/[.:/]/g, '.')) }).first().click();
  await expect(page.getByRole('link', { name: /agent skill.+notes/ })).toBeVisible();
  await expect(page.getByText('webmcp', { exact: false })).toHaveCount(0);
});

test('live webmcp activation renders, survives restart as saved detail, then cleans up', async ({ page, request }) => {
  const liveId = 'web:webmcp-qa.example.test';
  const liveUrl = `/rook/client/environments/${encodeURIComponent(liveId)}`;
  await request.post('/rook/environments/activate', { data: {
    environment_id: liveId,
    capabilities: [
      { type: 'webmcp', tools },
      { type: 'skill', files: { 'SKILL.md': '---\nname: webmcp\ndescription: Ordinary collision skill\n---\nOrdinary body.' } },
    ],
    metadata: { title: 'WebMCP QA' },
  } });
  await page.goto('/rook/client/');
  await expect(page.getByText('webmcp · 1').first()).toBeVisible({ timeout: 7000 });
  await page.getByRole('link', { name: new RegExp(liveId.replace(/[.:/]/g, '.')) }).first().click();
  await expect(page.getByRole('link', { name: /agent skill.+webmcp.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ })).toBeVisible();
  await page.getByRole('link', { name: /^webmcp.+webmcp.+observer supplied/ }).click();
  await page.getByText('find_items', { exact: true }).click();
  // Reuse skill accordion styling: one custom disclosure marker, not two.
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('display', 'flex');
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('list-style-type', 'none');
  await expect(page.getByText('café', { exact: false })).toBeVisible();
  await expect(page.getByText('set_status', { exact: true })).toBeVisible();
  await page.goto(`${liveUrl}/skills/webmcp`);
  await page.getByText('SKILL.md', { exact: true }).click();
  await expect(page.getByText('Ordinary body.', { exact: false })).toBeVisible();
  // Outside the activity window nothing is listed, but saved detail still renders the bundle.
  run('stop'); runWithShortWindow();
  await page.goto('/rook/client/');
  await expect(page.getByText('No recently active environments')).toBeVisible({ timeout: 7000 });
  await page.goto(`${liveUrl}/webmcp`);
  await expect(page.getByText('find_items', { exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByText('find_items', { exact: true }).click();
  // Reuse skill accordion styling: one custom disclosure marker, not two.
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('display', 'flex');
  await expect(page.locator('summary').filter({ hasText: 'find_items' })).toHaveCSS('list-style-type', 'none');
  await expect(page.getByText('café', { exact: false })).toBeVisible();
  await expect(page.getByText('set_status', { exact: true })).toBeVisible();
  run('stop'); run(); seed();
});
