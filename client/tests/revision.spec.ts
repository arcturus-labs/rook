import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const run = (...args: string[]) => execFileSync(resolve('../scripts/run.sh'), args, { env: process.env, timeout: 90000 });
const seed = () => execFileSync(resolve('../scripts/seed.sh'), [], { env: process.env, timeout: 20000 });

// Revision-round TDD spec: brand, density, name-based artifact routing.
// Written BEFORE implementation; expected to FAIL against the first-pass build.
const id = 'web:docs.example.test';
const enc = encodeURIComponent(id);
const envUrl = `/rook/client/environments/${enc}`;

test('revision list: bird brand, Environments breadcrumb, compact whole-row links, no stale strings', async ({ page }) => {
  await page.goto('/rook/client/environments');
  const header = page.locator('header.site');
  await expect(header.getByRole('img', { name: /rook/i })).toBeVisible();
  await expect(header.getByText('Rook', { exact: true })).toBeVisible();
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByText('Environments', { exact: true })).toBeVisible();
  // Whole row clickable: the link name contains the id plus its chips.
  const row = page.getByRole('link', { name: new RegExp(id.replace(/[.:/]/g, '.') + '.+agent skill') });
  await expect(row).toBeVisible();
  await expect(page.getByText('agent skill · 1').first()).toBeVisible();
  // Removed first-pass strings and surfaces.
  for (const stale of ['Active environments', 'Read-only', 'Environment observer', 'What Rook sees right now', 'Updates every 5 seconds', 'Inspection does not grant permission', 'Local to this device']) {
    await expect(page.getByText(stale, { exact: false })).toHaveCount(0);
  }
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
});

test('revision environment: Capabilities/Reminders tables, provenance column, metadata footer link, no paths', async ({ page }) => {
  await page.goto(envUrl);
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByText(id, { exact: false })).toBeVisible();
  await expect(page.getByText('Capabilities', { exact: true })).toBeVisible();
  await expect(page.getByText('Reminders', { exact: true })).toBeVisible();
  const skillRow = page.getByRole('link', { name: /agent skill.+documentation.+observer supplied/ });
  await expect(skillRow).toBeVisible();
  await expect(page.getByRole('link', { name: /llms\.txt.+llms\.txt.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /reminder.+AGENTS\.md.+observer supplied/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /metadata/i })).toBeVisible();
  // No artifact contents or materialized paths on this page.
  await expect(page.getByText('Read the reference before suggesting changes.', { exact: false })).toHaveCount(0);
  await expect(page.getByText(/\.rook-demo/, { exact: false })).toHaveCount(0);
  await skillRow.click();
  await expect(page).toHaveURL(new RegExp('/skills/documentation$'));
});

test('revision skill page: breadcrumb, copy path, header, connected accordions', async ({ page }) => {
  await page.goto(`${envUrl}/skills/documentation`);
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByText('documentation', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy path' })).toBeVisible();
  await expect(page.getByText('SKILL.md', { exact: true })).toBeVisible();
  await expect(page.getByText('Expand a file', { exact: false })).toHaveCount(0);
  await page.getByText('references/guide.md', { exact: true }).click();
  await expect(page.getByText('<script>alert("plain text only")</script>', { exact: false })).toBeVisible();
});

test('revision text artifacts: llms.txt, reminder, metadata pages', async ({ page }) => {
  await page.goto(`${envUrl}/llms.txt`);
  await expect(page.getByText('Read-only sample guidance for agents.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy path' })).toBeVisible();
  await page.goto(`${envUrl}/reminders/AGENTS.md`);
  await expect(page.getByText('Check the current documentation before answering.', { exact: false })).toBeVisible();
  await page.goto(`${envUrl}/metadata`);
  await expect(page.getByText('"readOnly": true', { exact: false })).toBeVisible();
});

test('revision routing: an encoded ID survives the new routes', async ({ page, request }) => {
  const environment_id = 'web:qa/a';
  await request.post('/rook/environments/activate', { data: { environment_id } });
  {
    await page.goto('/rook/client/environments');
    await page.getByRole('link', { name: new RegExp(environment_id.replace(/[.:/]/g, '.')) }).first().click();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('.here')).toHaveText(environment_id);
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Environments');
  }
  // Saved detail/files persist after restart empties presence; cleanup is a restart plus reseed.
  run('stop'); run(); seed();
});
