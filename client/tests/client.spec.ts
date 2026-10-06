import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const id = 'web:https://docs.example.test';
const detail = `/rook/client/environments/id-${encodeURIComponent(id)}`;
const run = (...args: string[]) => execFileSync(resolve('../scripts/run.sh'), args, { env: process.env, timeout: 90000 });
const seed = () => execFileSync(resolve('../scripts/seed.sh'), [], { env: process.env, timeout: 20000 });

test('list, snapshot detail, every capability, safe accordions and direct links', async ({ page }) => {
  await page.goto('/rook/client/');
  await expect(page.getByRole('heading', { name: 'Active environments' })).toBeVisible();
  await expect(page.getByRole('link', { name: id, exact: true })).toBeVisible();
  await expect(page.getByText('skill · 1').first()).toBeVisible();
  await page.getByRole('link', { name: id, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible();
  await expect(page.getByText('Check the current documentation before answering.', { exact: false })).toBeVisible();
  await expect(page.getByText('"readOnly": true', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Inspect skill documentation' }).click();
  await expect(page.getByRole('heading', { name: 'Skill header' })).toBeVisible();
  await page.getByText('references/guide.md', { exact: true }).click();
  await expect(page.getByText('<script>alert("plain text only")</script>', { exact: false })).toBeVisible();
  await expect(page.getByText('examples/request.json', { exact: true })).toBeVisible();
  const url = page.url(); await page.reload();
  await expect(page.getByRole('heading', { name: 'Skill header' })).toBeVisible();
  expect(page.url()).toBe(url);
  await page.getByRole('link', { name: 'Back to environment' }).click();
  await page.getByRole('link', { name: 'Inspect llms.txt' }).click();
  await expect(page.getByText('Read-only sample guidance for agents.', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Back to environment' }).click();
  await expect(page.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /refresh/i })).toHaveCount(0);
  let requests = 0;
  page.on('request', r => { if (r.url().includes('/rook/environments')) requests++; });
  await page.waitForTimeout(5600); expect(requests).toBe(0);
  await page.getByRole('link', { name: 'Active environments', exact: true }).first().click();
  await page.getByRole('link', { name: 'web:https://empty.example.test', exact: true }).click();
  await expect(page.getByText('No capabilities')).toBeVisible();
  await expect(page.getByText('No reminders')).toBeVisible();
  await page.goto('/rook/client/environments/id-missing');
  await expect(page.getByRole('alert')).toContainText('Environment not found');
  await page.goto(detail + '/capabilities/999');
  await expect(page.getByRole('alert')).toContainText('Capability not found');
});

test('loading, empty, five-second poll, stable DOM, activation/deactivation', async ({ page, request }) => {
  await page.route('**/rook/environments?*', async route => { await new Promise(r => setTimeout(r, 500)); await route.continue(); });
  await page.goto('/rook/client/');
  await expect(page.getByRole('status')).toHaveText('Loading environments…');
  const row = page.getByRole('link', { name: id, exact: true });
  await expect(row).toBeVisible();
  await row.focus();
  await row.evaluate(el => { (window as any).retainedRow = el; });
  await page.waitForTimeout(5800);
  expect(await row.evaluate(el => (window as any).retainedRow === el)).toBe(true);
  await expect(row).toBeFocused();
  await request.post('/rook/environments/activate', { data: { environment_id: 'web:poll-example' } });
  await expect(page.getByRole('link', { name: 'web:poll-example', exact: true })).toBeVisible({ timeout: 7000 });
  await request.post('/rook/environments/deactivate', { data: { environment_id: 'web:poll-example' } });
  await expect(page.getByRole('link', { name: 'web:poll-example', exact: true })).toHaveCount(0, { timeout: 7000 });
  const active = await request.get('/rook/environments');
  for (const environment_id of Object.keys(await active.json())) await request.post('/rook/environments/deactivate', { data: { environment_id } });
  await expect(page.getByText('No active environments')).toBeVisible({ timeout: 7000 });
  seed();
});

test('real outage retains rows, logs once, recovers after restart with empty active set', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  await page.goto('/rook/client/');
  await expect(page.getByRole('link', { name: id, exact: true })).toBeVisible();
  run('stop');
  try {
    await expect(page.getByRole('alert')).toContainText('Cannot connect', { timeout: 7000 });
    await expect(page.getByRole('link', { name: id, exact: true })).toBeVisible();
    await page.waitForTimeout(5600);
    expect(diagnostics.filter(line => line.includes('failure'))).toHaveLength(1);
    run();
    await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 7000 });
    await expect(page.getByText('No active environments')).toBeVisible();
    expect(diagnostics.filter(line => line.includes('recovery'))).toHaveLength(1);
  } finally { run(); seed(); }
});

test('HTTP diagnostics correlate by request ID and never include payloads or sensitive URLs', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => { if (message.text().includes('rook.client')) diagnostics.push(message.text()); });
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ status: 500, headers: { 'x-request-id': 'qa-request-42' }, body: '{"secret":"PRIVATE_PAYLOAD"}' }));
  await page.goto('/rook/client/environments/id-PRIVATE_ENVIRONMENT');
  await expect(page.getByRole('alert')).toContainText('Could not load environment');
  expect(diagnostics.join('\n')).toContain('qa-request-42');
  expect(diagnostics.join('\n')).toContain('500');
  expect(diagnostics.join('\n')).not.toMatch(/PRIVATE_PAYLOAD|PRIVATE_ENVIRONMENT/);
});

test('slow polling never overlaps and leaving the list cancels further polls', async ({ page }) => {
  let calls = 0;
  await page.route('**/rook/environments?*', async route => {
    calls++;
    await new Promise(r => setTimeout(r, 6500));
    await route.continue().catch(() => {});
  });
  await page.goto('/rook/client/');
  await expect(page.getByRole('link', { name: id, exact: true })).toBeVisible({ timeout: 9000 });
  expect(calls).toBe(1);
  await page.getByRole('link', { name: id, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible();
  await page.waitForTimeout(5600);
  expect(calls).toBe(1);
});

test('initial connection failure recovers; rendering failures are friendly and privacy-safe', async ({ page }) => {
  const diagnostics: string[] = [];
  page.on('console', message => diagnostics.push(message.text()));
  let fail = true;
  await page.route('**/rook/environments?*', route => fail ? route.abort('failed') : route.continue());
  await page.goto('/rook/client/');
  await expect(page.getByRole('alert')).toContainText('Cannot connect');
  await expect(page.getByRole('status')).toHaveCount(0);
  fail = false;
  await expect(page.getByRole('link', { name: id, exact: true })).toBeVisible({ timeout: 7000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: { capabilities: [{ type: 'skill', path: 'safe', files: { 'SKILL.md': { PRIVATE_RENDER_CONTENT: 'secret' } } }] } }));
  await page.goto(detail + '/capabilities/0');
  await expect(page.getByRole('alert')).toContainText('Something went wrong');
  await expect(page.getByRole('link', { name: 'Back to active environments' })).toBeVisible();
  expect(diagnostics.join('\n')).toContain('"operation":"render"');
  expect(diagnostics.join('\n')).not.toContain('PRIVATE_RENDER_CONTENT');
});

test('encoded environment IDs stay distinct through navigation and direct links', async ({ page, request }) => {
  const ids = ['web:qa/a', 'web:qa%2Fa', '.', '..'];
  try {
    for (const environment_id of ids) await request.post('/rook/environments/activate', { data: { environment_id, metadata: { identity: environment_id } } });
    for (const id of ids) {
      await page.goto('/rook/client/');
      await page.getByRole('link', { name: id, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(id);
      await expect(page.getByText(`"identity": "${id}"`, { exact: false })).toBeVisible();
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(id);
    }
  } finally {
    for (const environment_id of ids) await request.post('/rook/environments/deactivate', { data: { environment_id } });
  }
});

test('same-named personal and observer capabilities have distinct accessible links', async ({ page }) => {
  await page.route('**/rook/environments/detail?*', route => route.fulfill({ json: {
    environment_id: id, reminders: [], metadata: {}, capabilities: [
      { type: 'skill', path: '/isolated/example/shared', files: { 'SKILL.md': '---\nname: shared\n---\nObserver' } },
      { type: 'skill', path: '/isolated/example/personal/shared', files: { 'SKILL.md': '---\nname: shared\n---\nPersonal' } },
    ],
  } }));
  await page.goto(detail);
  await expect(page.getByRole('link', { name: 'Inspect skill shared at /isolated/example/shared', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Inspect skill shared at /isolated/example/personal/shared', exact: true })).toBeVisible();
});
