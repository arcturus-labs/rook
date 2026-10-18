import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const id = 'web:docs.example.test';
const enc = encodeURIComponent(id);
const envUrl = `/rook/client/environments/${enc}`;
const run = (...args: string[]) => execFileSync(resolve('../scripts/run.sh'), args, { env: process.env, timeout: 90000 });
// Presence is a window over persisted activation times, so restarting alone keeps rows.
// Restarting with a one-second window leaves every environment behind without deleting data.
const runWithShortWindow = () => execFileSync(resolve('../scripts/run.sh'), [], { env: { ...process.env, ENVIRONMENT_ACTIVATION_TTL_SECONDS: '1' }, timeout: 90000 });
const seed = () => execFileSync(resolve('../scripts/seed.sh'), [], { env: process.env, timeout: 20000 });

test('list, environment tables, every artifact page, safe accordions and direct links', async ({ page }) => {
  await page.goto('/rook/client/');
  await expect(page.getByRole('img', { name: 'Rook' })).toBeVisible();
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByText('Environments', { exact: true })).toBeVisible();
  const row = page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.') + '.+agent skill') });
  await expect(row).toBeVisible();
  await expect(page.getByText('agent skill · 1').first()).toBeVisible();
  await row.click();
  await expect(page.getByText('Capabilities', { exact: true })).toBeVisible();
  await expect(page.getByText('Reminders', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /llms\.txt.+llms\.txt.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /reminder.+AGENTS\.md.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /metadata/i })).toBeVisible();
  await page.getByRole('link', { name: /agent skill.+documentation.+observer supplied/ }).click();
  await expect(page).toHaveURL(new RegExp('/skills/documentation$'));
  await expect(page.getByText('SKILL.md', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy path' })).toBeVisible();
  await page.getByText('references/guide.md', { exact: true }).click();
  await expect(page.getByText('<script>alert("plain text only")</script>', { exact: false })).toBeVisible();
  await expect(page.getByText('examples/request.json', { exact: true })).toBeVisible();
  const url = page.url(); await page.reload();
  await expect(page.getByText('SKILL.md', { exact: true })).toBeVisible();
  expect(page.url()).toBe(url);
  await page.goto(`${envUrl}/llms.txt`);
  await expect(page.getByText('Read-only sample guidance for agents.', { exact: false })).toBeVisible();
  await page.goto(`${envUrl}/reminders/AGENTS.md`);
  await expect(page.getByText('Check the current documentation before answering.', { exact: false })).toBeVisible();
  await page.goto(`${envUrl}/metadata`);
  await expect(page.getByText('"readOnly": true', { exact: false })).toBeVisible();
  await page.goto(envUrl);
  await expect(page.getByRole('button', { name: /refresh/i })).toHaveCount(0);
  let requests = 0;
  page.on('request', r => { if (r.url().includes('/rook/environments')) requests++; });
  await page.waitForTimeout(5600); expect(requests).toBe(0);
  await page.getByRole('link', { name: 'Environments', exact: true }).first().click();
  await page.getByRole('link', { name: /web:empty\.example\.test/ }).click();
  await expect(page.getByText('No capabilities')).toBeVisible();
  await expect(page.getByText('No reminders')).toBeVisible();
  await page.goto('/rook/client/environments/missing');
  await expect(page.getByRole('alert')).toContainText('Environment not found');
  await page.goto(`${envUrl}/skills/missing`);
  await expect(page.getByRole('alert')).toContainText('Skill not found');
});

test('loading, empty, five-second poll, stable DOM, activation and window expiry', async ({ page, request }) => {
  await page.route('**/rook/environments', async route => { await new Promise(r => setTimeout(r, 500)); await route.continue(); });
  await page.goto('/rook/client/');
  await expect(page.getByRole('status')).toHaveText('Loading environments…');
  const row = page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first();
  await expect(row).toBeVisible();
  await row.focus();
  await row.evaluate(el => { (window as any).retainedRow = el; });
  await page.waitForTimeout(5800);
  expect(await row.evaluate(el => (window as any).retainedRow === el)).toBe(true);
  await expect(row).toBeFocused();
  await request.post('/rook/environments/activate', { data: { environment_id: 'web:poll-example' } });
  await expect(page.getByRole('link', { name: /web:poll-example/ })).toBeVisible({ timeout: 7000 });
  // Restart keeps presence inside the window; only leaving the window empties the list.
  run('stop'); run();
  await expect(page.getByRole('link', { name: /web:poll-example/ })).toBeVisible({ timeout: 7000 });
  run('stop'); runWithShortWindow();
  await expect(page.getByRole('link', { name: /web:poll-example/ })).toHaveCount(0, { timeout: 7000 });
  await expect(page.getByText('No recently active environments')).toBeVisible({ timeout: 7000 });
  // Saved detail outlives the window: there is no deactivation endpoint and nothing is deleted.
  expect((await request.get(`/rook/environments/detail?environment_id=${encodeURIComponent(id)}`)).ok()).toBeTruthy();
  run('stop'); run(); seed();
});

test('real outage retains rows, logs once, and recovers with presence intact after restart', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  await page.goto('/rook/client/');
  await expect(page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first()).toBeVisible();
  run('stop');
  try {
    await expect(page.getByRole('alert')).toContainText('Cannot connect', { timeout: 7000 });
    await expect(page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first()).toBeVisible();
    await page.waitForTimeout(5600);
    expect(diagnostics.filter(line => line.includes('failure'))).toHaveLength(1);
    run();
    await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 7000 });
    await expect(page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first()).toBeVisible();
    expect(diagnostics.filter(line => line.includes('recovery'))).toHaveLength(1);
  } finally { run(); seed(); }
});

test('HTTP diagnostics correlate by request ID and never include payloads or sensitive URLs', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ status: 500, headers: { 'x-request-id': 'qa-request-42' }, body: '{"secret":"PRIVATE_PAYLOAD"}' }));
  await page.goto('/rook/client/environments/PRIVATE_ENVIRONMENT');
  await expect(page.getByRole('alert')).toContainText('Could not load environment');
  expect(diagnostics.join('\n')).toContain('qa-request-42');
  expect(diagnostics.join('\n')).toContain('500');
  expect(diagnostics.join('\n')).not.toMatch(/PRIVATE_PAYLOAD|PRIVATE_ENVIRONMENT/);
});

test('slow polling never overlaps and leaving the list cancels further polls', async ({ page }) => {
  let calls = 0;
  await page.route('**/rook/environments', async route => {
    calls++;
    await new Promise(r => setTimeout(r, 6500));
    await route.continue().catch(() => {});
  });
  await page.goto('/rook/client/');
  await expect(page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first()).toBeVisible({ timeout: 9000 });
  expect(calls).toBe(1);
  await page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first().click();
  await expect(page.getByText('Capabilities', { exact: true })).toBeVisible();
  await page.waitForTimeout(5600);
  expect(calls).toBe(1);
});

test('initial connection failure recovers; rendering failures are friendly and privacy-safe', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => diagnostics.push(message.text()));
  let fail = true;
  await page.route('**/rook/environments', route => fail ? route.abort('failed') : route.continue());
  await page.goto('/rook/client/');
  await expect(page.getByRole('alert')).toContainText('Cannot connect');
  await expect(page.getByRole('status')).toHaveCount(0);
  fail = false;
  await expect(page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.')) }).first()).toBeVisible({ timeout: 7000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: { capabilities: [{ type: 'skill', name: 'bad', path: 'safe', files: { 'SKILL.md': { PRIVATE_RENDER_CONTENT: 'secret' } } }] } }));
  await page.goto(`${envUrl}/skills/bad`);
  await expect(page.getByRole('alert')).toContainText('Something went wrong');
  await expect(page.getByRole('link', { name: 'Back to environments' })).toBeVisible();
  expect(diagnostics.join('\n')).toContain('"operation":"render"');
  expect(diagnostics.join('\n')).not.toContain('PRIVATE_RENDER_CONTENT');
});

test('encoded environment IDs stay distinct through navigation and direct links', async ({ page, request }) => {
  const ids = ['web:qa/a', 'web:qa%2Fa'];
  { // block-scoped activations; restart cleanup at the end (no deactivation endpoint).
    for (const environment_id of ids) await request.post('/rook/environments/activate', { data: { environment_id, metadata: { identity: environment_id } } });
    for (const id of ids) {
      await page.goto('/rook/client/');
      await page.getByRole('link', { name: new RegExp('^' + id.replace(/[.:/%]/g, '.')) }).first().click();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Environments');
      const here = page.getByRole('navigation', { name: 'Breadcrumb' }).locator('.here');
      await expect(here).toHaveText(id);
      await page.reload();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('.here')).toHaveText(id);
    }
  }
  // Presence survives restart inside the activity window; cleanup is a restart plus reseed.
  run('stop'); run(); seed();
});
