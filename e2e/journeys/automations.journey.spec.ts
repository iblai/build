import { test, expect, appHost as root, platformKey } from './helpers';
import type { Locator, Page } from '@playwright/test';
import { asUser, usernameOf } from './build-helpers';
import { expectSoundAt412 } from './a11y';

/**
 * Automations journey — an agent's scheduled tasks through the SDK's Tasks tab, Base's agent first
 * (spec 002: AUTO-01 to AUTO-06). Tasks it schedules carry `E2E` and are deleted again.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const automationsPage = `${appHost}/automations`;

const main = (page: Page) => page.locator('#main-content');

/** Picks the calendar's last day, always next month: the SDK starts a task at noon today, refused once noon has passed. */
const pickFutureDay = (dialog: Locator) => dialog.getByRole('button', { name: /^\d{1,2}$/ }).last().click();

/** The journey's own tasks, as the SDK lists them. */
const tasks = (page: Page) => main(page).getByText(/^E2E task \d+$/);

/** The agent's tasks as the SDK counts them, or NaN until its list has drawn. */
const total = async (page: Page) =>
  Number((await main(page).getByText('Total Tasks', { exact: true }).locator('xpath=..').innerText({ timeout: 60_000 })).replace(/\D+/g, '') || NaN);

/** Deletes the first E2E task listed, through its confirmation, once the platform has taken the delete; returns its name. */
async function deleteFirst(page: Page) {
  const name = (await tasks(page).first().textContent())!.trim();
  // The task's row is a button too, and holds its own Delete task.
  const row = main(page).getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
  await row.getByRole('button', { name: 'Delete task', exact: true }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm.getByText(/Are you sure you want to delete/)).toBeVisible();
  const [deleted] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'DELETE'),
    confirm.getByRole('button', { name: 'Delete Task' }).click(),
  ]);
  expect(deleted.status(), `deleting ${name}`).toBeLessThan(300);
  await expect(confirm).toBeHidden({ timeout: 30_000 });
  return name;
}

test.describe.configure({ mode: 'serial' });

test.describe('automations journey', () => {
  test('AUTO-01 · Automations shows the picked agent’s tasks, or none, and offers to schedule one', async ({ page }) => {
    await page.goto(automationsPage);
    await expect(page).toHaveTitle('Automations · Base', { timeout: 30_000 });
    await expect(main(page).getByLabel('Agent')).toBeVisible({ timeout: 60_000 });
    await expect(main(page).getByRole('button', { name: 'Schedule Task' }).first()).toBeVisible({ timeout: 60_000 });
    await expectSoundAt412(page, ['[data-slot=page-header]', '#main-content label:has(> select)']);
  });

  test('AUTO-05 · a task with no name is named beside its field, and nothing is saved', async ({ page }) => {
    await page.goto(automationsPage);
    await main(page).getByRole('button', { name: 'Schedule Task' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await pickFutureDay(dialog);
    // The SDK names an empty name once the field was typed in.
    const name = dialog.getByPlaceholder('Enter task name');
    await name.fill('x');
    await name.fill('');
    await expect(dialog.getByText('Task name is required')).toBeVisible();
    // Sent anyway, the platform refuses it: the dialog stays open and no task is listed.
    await dialog.getByRole('button', { name: 'Schedule Task' }).click();
    await expect(page.getByText('Failed to schedule task', { exact: false })).toBeVisible({ timeout: 30_000 });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
  });

  test('AUTO-02 · a scheduled task is listed with its schedule', async ({ page }) => {
    await page.goto(automationsPage);
    await main(page).getByRole('button', { name: 'Schedule Task' }).first().click();
    const dialog = page.getByRole('dialog');
    await pickFutureDay(dialog);
    await dialog.getByPlaceholder('Enter task name').fill(`E2E task ${Date.now()}`);
    await dialog.getByPlaceholder('Enter task prompt').fill('Say hello.');
    await dialog.getByRole('button', { name: 'Schedule Task' }).click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(main(page).getByText(/^E2E task \d+$/).first()).toBeVisible({ timeout: 30_000 });
  });

  test('AUTO-03 · a task opens its run logs', async ({ page }) => {
    await page.goto(automationsPage);
    await main(page).getByText(/^E2E task \d+$/).first().click();
    await expect(main(page).getByText(/Logs for|No run logs for this task yet\./).first()).toBeVisible({ timeout: 30_000 });
  });

  test('AUTO-04 · deleting a task asks first, and after a reload it is gone', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await page.goto(automationsPage);
    await expect(tasks(page).first()).toBeVisible({ timeout: 60_000 });
    const before = await total(page);
    const name = await deleteFirst(page);
    await page.reload();
    // The list has drawn once its count has: one fewer, and the task no longer in it.
    await expect.poll(() => total(page), { timeout: 60_000 }).toBe(before - 1);
    await expect(main(page).getByText(name, { exact: true })).toHaveCount(0);
    // Whatever earlier runs left scheduled goes too: an E2E task would run, and spend, next month.
    for (let left = before - 1; (await tasks(page).count()) > 0; left--) {
      await deleteFirst(page);
      await expect.poll(() => total(page), { timeout: 60_000 }).toBe(left - 1);
    }
  });
});

test.describe('automations journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('AUTO-06 · a member is told scheduling needs an admin, and the platform refuses the change', async ({ page }) => {
    await page.goto(automationsPage);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    const me = await usernameOf(page);
    const made = await asUser(page, 'POST', `/api/ai-mentor/orgs/${platformKey}/users/${me}/periodic-agents/`, { title: 'E2E refused', prompt: 'x' });
    expect([400, 401, 403]).toContain(made.status);
    expect(made.status).not.toBe(201);
  });
});
