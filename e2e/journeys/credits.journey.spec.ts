import type { Page } from '@playwright/test';
import { test, expect, appHost as root, platformKey, navItem } from './helpers';
import {
  answerRequests,
  archiveIs,
  billingIs,
  composer,
  deploysRefused,
  description,
  platformRowIs,
  platformsAre,
  projectUrl,
  projectView,
  seedVersions,
  showsVersion,
  startProject,
  version,
  type BillingAnswer,
} from './build-helpers';

/**
 * Credits journey — running out of credits, the SDK's way (spec 008: CRED-01 to CRED-18). An
 * admin is offered their plan to change, or one-time credits, on the page they were on; a member
 * is told to contact their admin; Base's own refusals (the builder, publishing, previews) take the
 * same path. As the admin, then as the member.
 *
 * The test platform cannot be run out of credits, and has no credit account to read a plan from,
 * so a refusal is answered here as the platform answers one, and the platform's billing read
 * (`GET /api/billing/account/`) answers with a plan. The plans themselves are the platform's own;
 * no journey changes a real plan or opens a checkout.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

/** The platform's plan and balance, where it has a credit account. */
const PRO: BillingAnswer = { plan_key: 'premium', available_credits: '120' };

/** Out of credits, as the page hears it: the event Base's calls, the builder chat and an embedded agent dispatch. */
const outOfCredits = (page: Page, detail: Record<string, unknown> = {}) =>
  page.evaluate((detail) => {
    document.dispatchEvent(
      new CustomEvent('creditsexhausted', { cancelable: true, detail: { type: 'credits.exhausted', error: 'Insufficient balance', ...detail } }),
    );
  }, detail);

/** The signed-in shell, where the handler lives, at any width. */
const shellReady = (page: Page) =>
  expect(page.getByRole('banner').getByRole('button', { name: 'More options' })).toBeVisible({ timeout: 30_000 });

/** The admin's plan picker, in change mode. */
const changePicker = (page: Page) => page.getByRole('dialog', { name: 'Change Your Plan' });

/** The top bar's Admin mode switch, which shows from 768 px; found narrower too, to read. */
const adminSwitch = (page: Page) => page.getByRole('switch', { name: 'Admin mode', includeHidden: true });

/** Switches to User mode: in the top bar, or on a phone in the sidebar's drawer, as an admin would. */
async function userMode(page: Page) {
  if (page.viewportSize()!.width >= 768) {
    await adminSwitch(page).click();
  } else {
    await page.getByRole('button', { name: /toggle sidebar/i }).click();
    // The drawer's own switch: the top bar's is hidden below 768 px.
    await page.getByRole('switch', { name: 'Admin mode' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('switch', { name: 'Admin mode' })).toHaveCount(0);
  }
  await expect(adminSwitch(page)).not.toBeChecked();
}

/** The SDK's one-line notices. */
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text });
const ADMIN_TOAST = "You've run out of credits. Add credits to continue.";

/** Every dialog that offers plans, from now on in this document, seen or not. */
async function watchPickers(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { e2ePickerSeen: boolean };
    w.e2ePickerSeen = false;
    new MutationObserver(() => {
      for (const dialog of document.querySelectorAll('[role="dialog"]'))
        if (/(Change|Choose) Your Plan/.test(dialog.textContent ?? '')) w.e2ePickerSeen = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  return () => page.evaluate(() => (window as unknown as { e2ePickerSeen: boolean }).e2ePickerSeen);
}

/** How many plans a pricing session offers: its `plans` with a checkout, or the older links. */
function plansIn(session: { plans?: { checkout_url?: string }[]; payment_link_url?: string }): number {
  if (Array.isArray(session.plans) && session.plans.length) return session.plans.filter((plan) => plan.checkout_url).length;
  try {
    return Object.values(JSON.parse(session.payment_link_url ?? '{}')).filter((link) => typeof link === 'string' && link.trim()).length;
  } catch {
    return 0;
  }
}

/** A project with ready version 1, whose archive the platform holds, for the publish and preview refusals. */
async function seededProject(page: Page, status: 'ready' | 'preparing', artifactId: number) {
  const id = await startProject(page, description('a page that says hello'));
  await seedVersions(page, id, [{ ...version(1, { status }), artifactId }], status === 'ready' ? 1 : null);
  await archiveIs(page, artifactId);
  return id;
}

test.beforeEach(async ({ page }) => {
  // No journey changes a real plan.
  await page.route(/\/stripe\/plans\/change\/$/, (route) => route.abort('blockedbyclient'));
});

test.describe('credits journey: an admin', () => {
  // Starting a project may set Base up on the platform first (BUILD-05).
  test.setTimeout(5 * 60_000);

  test('CRED-01 · an admin refused for credits gets a notice and, on the same page, the plan picker to change their plan, theirs marked current', async ({ page }) => {
    await billingIs(page, () => PRO);
    // Base's own call refused: Home's list of projects.
    let refused = 0;
    await page.route(/\/projects\/\?shared=true/, (route) => {
      if (route.request().method() !== 'GET' || refused++) return route.fallback();
      return route.fulfill({ status: 402, json: { detail: 'Insufficient credits.', error: 'Insufficient balance' } });
    });
    await page.goto(appHost);
    await expect(toast(page, ADMIN_TOAST)).toBeVisible({ timeout: 30_000 });
    const picker = changePicker(page);
    await expect(picker).toBeVisible({ timeout: 30_000 });
    await expect(picker.getByText(/^You're on the .+ plan\. Upgrades are charged today\.$/)).toBeVisible();
    await expect(picker.locator('[data-current="true"]')).toHaveAttribute('data-testid', 'plan-card-premium');
    await expect(picker.getByTestId('plan-card-premium').getByRole('button', { name: 'Current Plan' })).toBeDisabled();
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}`);
  });

  test('CRED-02 · Add One-Time Credits closes the picker and opens the platform’s Billing', async ({ page }) => {
    await billingIs(page, () => PRO);
    // The SDK's own call refused: the top bar's unread count, through the data layer's 402. The data
    // layer retries it five times, about 31 s, before handing it over, so it stays refused.
    await page.route(/\/notifications-count\/(\?|$)/, (route) => route.fulfill({ status: 402, json: { error: 'Insufficient balance' } }));
    await page.goto(`${appHost}/profile`);
    const picker = changePicker(page);
    await expect(picker).toBeVisible({ timeout: 60_000 });
    await picker.getByRole('button', { name: 'Add One-Time Credits' }).click();
    await expect(picker).toBeHidden();
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}/admin/billing`, { timeout: 30_000 });
  });

  test('CRED-03 · a plan change the platform accepts shows the new plan and balance without a reload', async ({ page }) => {
    await platformRowIs(page, (row) => ({ ...row, show_paywall: true }));
    let plan: BillingAnswer = PRO;
    const reads = await billingIs(page, () => plan);
    const changes: { url: string; body: unknown }[] = [];
    await page.route(/\/stripe\/plans\/change\/$/, async (route) => {
      changes.push({ url: route.request().url(), body: route.request().postDataJSON() });
      plan = { plan_key: 'max', available_credits: '5000' };
      await route.fulfill({ json: { status: 'updated' } });
    });
    await page.goto(`${appHost}/profile`);
    const balance = page.getByTestId('credit-balance-trigger');
    await expect(balance).toHaveAttribute('aria-label', '120 credits remaining', { timeout: 30_000 });
    await outOfCredits(page);
    const picker = changePicker(page);
    await expect(picker.locator('[data-current="true"]')).toHaveAttribute('data-testid', 'plan-card-premium', { timeout: 30_000 });
    const before = reads.length;
    await picker.getByTestId('plan-card-max').getByRole('button').click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /^You're now on the .+ plan\./ })).toBeVisible({ timeout: 30_000 });
    await expect(picker).toBeHidden();
    expect(changes).toEqual([{ url: expect.stringContaining('/api/service/platforms/main/stripe/plans/change/'), body: expect.objectContaining({ plan_key: 'max' }) }]);
    await expect.poll(() => reads.length).toBeGreaterThan(before);
    await expect(balance).toHaveAttribute('aria-label', '5,000 credits remaining');
    // Opened again by a later refusal (within a second, it would be the same one: CRED-08), the new plan is the current one.
    await page.waitForTimeout(1_500);
    await outOfCredits(page);
    await expect(changePicker(page).locator('[data-current="true"]')).toHaveAttribute('data-testid', 'plan-card-max', { timeout: 30_000 });
  });

  test('CRED-04 · closed, the picker leaves the page as it was, and the next refusal opens it again', async ({ page }) => {
    await billingIs(page, () => PRO);
    await page.goto(appHost);
    const box = page.getByLabel('What do you want to build?');
    await box.fill('A page for a bakery’s weekly bread.');
    await outOfCredits(page);
    const picker = changePicker(page);
    await expect(picker).toBeVisible({ timeout: 30_000 });
    await picker.getByRole('button', { name: 'Close' }).click();
    await expect(picker).toBeHidden();
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}`);
    await expect(box).toHaveValue('A page for a bakery’s weekly bread.');
    // An embedded agent's refusal, a while later.
    await page.waitForTimeout(1_500);
    await outOfCredits(page, { audience: 'admin' });
    await expect(picker).toBeVisible({ timeout: 30_000 });
  });

  test('CRED-05 · with billing turned off, an admin refused for credits goes to Billing, as before, from User mode too', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __ENV__: Record<string, string> }).__ENV__ = { NEXT_PUBLIC_STRIPE_ENABLED: 'false' };
    });
    const billing = (url: URL) => url.pathname === `/platform/${platformKey}/admin/billing`;
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    let pickerSeen = await watchPickers(page);
    await outOfCredits(page);
    await expect(page).toHaveURL(billing, { timeout: 30_000 });
    expect(await pickerSeen()).toBe(false);

    // In User mode, Admin mode comes back on, or the admin area would send them home.
    await page.goto(`${appHost}/profile`);
    await userMode(page);
    pickerSeen = await watchPickers(page);
    await outOfCredits(page);
    await expect(page).toHaveURL(billing, { timeout: 30_000 });
    await expect(adminSwitch(page)).toBeChecked();
    await expect(page.getByRole('heading', { level: 1, name: 'Billing', exact: true })).toBeVisible({ timeout: 30_000 });
    expect(await pickerSeen()).toBe(false);
  });

  test('CRED-06 · on a platform whose plan can’t be read, an admin refused for credits goes to Billing and is never shown a plan', async ({ page }) => {
    // Billing on, so Billing shows the platform's own; where it is off, Billing says so (CRED-17).
    await platformRowIs(page, (row) => ({ ...row, show_paywall: true }));
    const reads = await billingIs(page, () => ({ status: 400, detail: 'No credit account supported for this platform.' }));
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    const pickerSeen = await watchPickers(page);
    await outOfCredits(page);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}/admin/billing`, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Billing', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('tablist', { name: 'Billing sections' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Change Plan', exact: true })).toHaveCount(0);
    expect(reads.length).toBeGreaterThan(0);
    expect(await pickerSeen()).toBe(false);
  });

  test('CRED-07 · in User mode the same picker opens, and Add One-Time Credits turns Admin mode on, then opens Billing', async ({ page }) => {
    await billingIs(page, () => PRO);
    await page.goto(`${appHost}/profile`);
    await userMode(page);
    await expect(navItem(page, 'Billing')).toHaveCount(0);
    await outOfCredits(page);
    const picker = changePicker(page);
    await expect(picker.locator('[data-current="true"]')).toHaveAttribute('data-testid', 'plan-card-premium', { timeout: 30_000 });
    await picker.getByRole('button', { name: 'Add One-Time Credits' }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}/admin/billing`, { timeout: 30_000 });
    await expect(adminSwitch(page)).toBeChecked();
  });

  test('CRED-08 · one refusal that reaches Base twice within a second shows one notice and one picker', async ({ page }) => {
    await billingIs(page, () => PRO);
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    await page.evaluate(async () => {
      const refuse = () =>
        document.dispatchEvent(new CustomEvent('creditsexhausted', { cancelable: true, detail: { type: 'credits.exhausted', error: 'Insufficient balance' } }));
      refuse();
      await new Promise((resolve) => setTimeout(resolve, 200));
      refuse();
    });
    await expect(changePicker(page)).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1_500);
    await expect(changePicker(page)).toHaveCount(1);
    await expect(toast(page, ADMIN_TOAST)).toHaveCount(1);
  });

  test('CRED-10 · a request refused for credits ends so, keeps every ready version, and the picker opens with the project’s line', async ({ page }) => {
    await billingIs(page, () => PRO);
    const sent = await answerRequests(page, (ws) => ws.send(JSON.stringify({ error: 'Payment required', status_code: 402 })));
    const id = await startProject(page, description('a page that says hello'));
    await seedVersions(page, id, [version(1, { status: 'ready' })], 1);
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    await projectView(page, 'Chat');
    await composer(page).fill('Make the heading blue.');
    await composer(page).press('Enter');
    await expect(page.getByText('The platform refused the request: it’s out of credits.')).toBeVisible({ timeout: 30_000 });
    const picker = changePicker(page);
    await expect(picker.locator('[data-current="true"]')).toHaveAttribute('data-testid', 'plan-card-premium', { timeout: 30_000 });
    expect(sent.map((s) => s.prompt)).toEqual(['Make the heading blue.']);
    await picker.getByRole('button', { name: 'Close' }).click();
    await showsVersion(page, 1);
    await expect(page.getByRole('button', { name: 'Versions (1)' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}/projects/${id}`);
  });

  test('CRED-11 · a publish refused for credits says the platform is out of them, and the picker opens', async ({ page }) => {
    await billingIs(page, () => PRO);
    const id = await seededProject(page, 'ready', 990011);
    const deploys = await deploysRefused(page, 402, { detail: 'Insufficient credits.' });
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    await page.getByRole('region', { name: 'Preview' }).getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /^Publish / });
    await dialog.getByLabel('Address').fill(`e2e-credits-${Date.now()}`);
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    const picker = changePicker(page);
    await expect(picker).toBeVisible({ timeout: 60_000 });
    expect(deploys).toHaveLength(1);
    await picker.getByRole('button', { name: 'Close' }).click();
    await expect(dialog.getByRole('alert')).toContainText('This platform is out of credits.');
    await expect(dialog.getByText(/is live\./)).toHaveCount(0);
  });

  test('CRED-12 · a preview deploy refused for credits says so on the version, can be tried again, and the picker opens', async ({ page }) => {
    await billingIs(page, () => PRO);
    const id = await seededProject(page, 'preparing', 990012);
    const deploys = await deploysRefused(page, 402);
    await page.goto(projectUrl(id));
    const picker = changePicker(page);
    await expect(picker).toBeVisible({ timeout: 60_000 });
    await picker.getByRole('button', { name: 'Close' }).click();
    await projectView(page, 'Preview');
    const refused = page.getByRole('alert').filter({ hasText: 'Version 1 didn’t build: hosting refused it. This platform is out of credits.' });
    await expect(refused).toBeVisible();
    expect(deploys).toHaveLength(1);
    // Tried again a moment later: within a second of the first, a refusal counts as the same one (CRED-08).
    await page.waitForTimeout(1_500);
    await refused.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => deploys.length, { timeout: 60_000 }).toBe(2);
    await expect(picker).toBeVisible({ timeout: 30_000 });
  });

  test('CRED-16 · with no platform but main, /start offers a platform of their own, and no credits notice shows', async ({ page }) => {
    // A free-trial user: on ibl.ai’s shared platform alone, not its admin.
    await platformsAre(page, [{ key: 'main', platform_name: 'ibl.ai', is_admin: false }]);
    await page.goto(`${root}/start`);
    await expect(page.getByRole('heading', { name: 'Building needs a platform of your own' })).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(3_000);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/start');
  });

  test('CRED-17 · on a platform whose billing is off, Billing says so instead of the platform’s other settings', async ({ page }) => {
    await platformRowIs(page, (row) => ({ ...row, show_paywall: false }));
    await page.goto(`${appHost}/admin/billing`);
    await expect(page.getByRole('heading', { level: 1, name: 'Billing', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Billing is off on this platform')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav[aria-label="Organization settings"]')).toHaveCount(0);
  });

  test('CRED-19 · the plan picker opened from the top bar’s balance, Billing or Members’ credit limits asks for its plans with a return through the sign-in page', async ({ page }) => {
    await platformRowIs(page, (row) => ({ ...row, show_paywall: true }));
    await billingIs(page, () => PRO);
    const base = new URL(root).origin;
    /** Opens a picker with `open`, then checks the return its pricing session is asked with. */
    const returnsThroughSignIn = async (open: () => Promise<void>) => {
      const asked = page.waitForRequest((request) => request.method() === 'GET' && /\/stripe\/pricing-page-session\//.test(request.url()), { timeout: 30_000 });
      await open();
      const picker = changePicker(page);
      await expect(picker).toBeVisible({ timeout: 30_000 });
      const back = new URL(new URL((await asked).url()).searchParams.get('redirect_url') ?? 'about:blank');
      expect(back.origin, 'the sign-in service, not Base').not.toBe(base);
      expect(back.pathname).toBe('/login');
      expect(back.searchParams.get('app')).toBe('custom');
      expect(back.searchParams.get('redirect-to')).toBeTruthy();
      // The platform takes that return: its plans load.
      await expect(picker.locator('[data-testid^="plan-card-"]').first()).toBeVisible({ timeout: 30_000 });
      await picker.getByRole('button', { name: 'Close' }).click();
      await expect(picker).toBeHidden();
    };

    // The top bar's balance, its own Change Plan.
    await page.goto(`${appHost}/profile`);
    const balance = page.getByTestId('credit-balance-trigger');
    await expect(balance).toHaveAttribute('aria-label', '120 credits remaining', { timeout: 30_000 });
    await returnsThroughSignIn(async () => {
      await balance.click();
      await page.getByRole('button', { name: 'Change Plan', exact: true }).click();
    });
    // Billing, then Members’ credit limits: the SDK's Billing tab, its Change Plan.
    for (const at of [`${appHost}/admin/billing`, `${appHost}/settings/limits`]) {
      await page.goto(at);
      await returnsThroughSignIn(() => page.getByRole('button', { name: 'Change Plan', exact: true }).click({ timeout: 30_000 }));
    }
  });
});

test.describe('credits journey: an admin on a phone', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 915 } });

  test('CRED-09 · at 412 px every plan, Add One-Time Credits and Close are in reach of a thumb, and nothing scrolls sideways', async ({ page }) => {
    await billingIs(page, () => PRO);
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    await outOfCredits(page);
    const picker = changePicker(page);
    await expect(picker.locator('[data-current="true"]')).toBeVisible({ timeout: 30_000 });
    const plans = picker.locator('[data-testid^="plan-card-"]').getByRole('button');
    expect(await plans.count()).toBeGreaterThan(1);
    for (const control of [...(await plans.all()), picker.getByRole('button', { name: 'Add One-Time Credits' })]) {
      await control.scrollIntoViewIfNeeded();
      const box = (await control.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(412);
      expect(box.height).toBeGreaterThanOrEqual(36);
    }
    expect(await picker.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await picker.getByRole('button', { name: 'Close' }).tap();
    await expect(picker).toBeHidden();
  });
});

test.describe('credits journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('CRED-13 · a member is told their organization ran out of credits, with Contact Now, and offered no plan or Billing', async ({ page }) => {
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    await outOfCredits(page);
    const notice = page.getByRole('dialog', { name: 'Your organization has run out of credits' });
    await expect(notice).toBeVisible({ timeout: 30_000 });
    await expect(notice.getByRole('button', { name: /^Contact Now/ })).toBeVisible();
    await expect(toast(page, 'Your organization has run out of credits.')).toBeVisible();
    await expect(page.getByRole('dialog', { name: /Your Plan$/ })).toHaveCount(0);
    await expect(page.getByText('Add One-Time Credits')).toHaveCount(0);
    await expect(notice.getByRole('link', { name: /billing|credits|plan/i })).toHaveCount(0);
    await expect(notice.getByRole('button', { name: /billing|credits|plan/i })).toHaveCount(0);
    await expect(navItem(page, 'Billing')).toHaveCount(0);
  });

  test('CRED-14 · a member whose refusal carries a plan list gets the SDK’s plan picker, no plan marked current, and no checkout opens', async ({ page, context }) => {
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    const session = page.waitForResponse((res) => /\/stripe\/pricing-page-session\//.test(res.url()));
    const opened: string[] = [];
    context.on('page', (tab) => opened.push(tab.url()));
    const at = page.url();
    // The backend sends one only to a free-trial account owner; the SDK opens the picker for any non-admin whose 402 carries it.
    await outOfCredits(page, {
      audience: 'trial',
      pricing_table: { pricing_table_id: 'prctbl_e2e', publishable_key: 'pk_test_e2e', client_reference_id: 'e2e' },
    });
    const picker = page.getByRole('dialog', { name: 'Choose Your Plan' });
    await expect(picker).toBeVisible({ timeout: 30_000 });
    const offered = plansIn(await (await session).json());
    expect(offered).toBeGreaterThan(0);
    await expect(picker.locator('[data-testid^="plan-card-"]')).toHaveCount(offered, { timeout: 30_000 });
    await expect(picker.locator('[data-current="true"]')).toHaveCount(0);
    await expect(picker.getByRole('button', { name: 'Current Plan' })).toHaveCount(0);
    await expect(picker.getByRole('button', { name: 'Add One-Time Credits' })).toHaveCount(0);
    await page.waitForTimeout(2_000);
    expect(page.url()).toBe(at);
    expect(opened).toEqual([]);
  });

  test('CRED-15 · a member of a platform that sells its plans to its members gets the plan picker', async ({ page }) => {
    await platformRowIs(page, (row) => ({ ...row, metadata: { ...(row.metadata as object | undefined), is_advertising: true } }));
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    await outOfCredits(page);
    const picker = page.getByRole('dialog', { name: 'Choose Your Plan' });
    await expect(picker).toBeVisible({ timeout: 30_000 });
    await expect(picker.getByText('Pick a plan now to access our features.')).toBeVisible();
    await expect(toast(page, 'Your organization has run out of credits. Pick a plan to continue.')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Your organization has run out of credits' })).toHaveCount(0);
  });

  test('CRED-18 · Contact Now writes to the platform’s support address, or to Base’s own when the platform names none', async ({ page }) => {
    // The SDK opens the mail with window.open; kept here instead of reaching a mail client.
    await page.addInitScript(() => {
      const opened: string[] = [];
      (window as unknown as { e2eOpened: string[] }).e2eOpened = opened;
      window.open = ((url?: string | URL) => {
        opened.push(String(url ?? ''));
        return null;
      }) as typeof window.open;
    });
    await page.goto(`${appHost}/profile`);
    await shellReady(page);
    await outOfCredits(page);
    const notice = page.getByRole('dialog', { name: 'Your organization has run out of credits' });
    await notice.getByRole('button', { name: /^Contact Now/ }).click();
    await expect(notice).toBeHidden();
    const opened = await page.evaluate(() => (window as unknown as { e2eOpened: string[] }).e2eOpened);
    expect(opened).toHaveLength(1);
    const mail = new URL(opened[0]);
    expect(mail.protocol).toBe('mailto:');
    expect(decodeURIComponent(mail.pathname), 'the mail’s recipient').toMatch(/^[^@\s]+@[^@\s]+$/);
  });
});
