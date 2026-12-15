import { test, expect, appHost as root, platformKey, navItem, settleAuth } from './helpers';
import type { Browser, Page } from '@playwright/test';
import { platformsAre } from './build-helpers';

/**
 * Look journey — waits show motion, never words; the first screen and every page carry the new
 * look; SDK panels keep theirs; focus shows and edges hold (spec 003: LOOK-01 to LOOK-21).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const LOADING_WORDS = /Loading|Starting…|Saving…|Taking down…|Setting up Base|Checking that Base|Preparing version|Stopping after/;

/** Base's own visible text on the page: screen-reader-only text and SDK panels left out. */
const visibleText = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (el.closest('.sr-only, [data-sidebar], script, style')) continue;
      const box = el.getBoundingClientRect();
      if (box.width > 2 && box.height > 2 && getComputedStyle(el).visibility !== 'hidden') out.push(n.textContent ?? '');
    }
    return out.join(' ');
  });

/** A page as the member test account, who builds nothing. */
async function asMember(browser: Browser, browserName: string, use: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: `playwright/.auth/member-${browserName}.json` });
  try {
    await use(await context.newPage());
  } finally {
    await context.close();
  }
}

/** Opens a project whose newest version is ready, past newer ones without a version; returns its Preview pane. */
async function openBuiltProject(page: Page) {
  await page.goto(`${appHost}/projects`);
  const rows = page.getByRole('region', { name: 'On this platform' }).getByRole('link');
  await expect(rows.first()).toBeVisible({ timeout: 60_000 });
  // A failed or preparing version shows no frame.
  const ready = page.locator('[data-tone]').filter({ hasText: /^(Ready|Published|Changes not published)$/ });
  const built = rows.filter({ has: ready }).first();
  const more = page.getByRole('button', { name: 'Show more' });
  while (!(await built.isVisible())) {
    if (!(await more.isVisible())) throw new Error('No project with a ready version shows in the list, and it offers no more; the build journey makes one.');
    const before = await rows.count();
    await more.click();
    await expect.poll(() => rows.count(), { timeout: 60_000 }).toBeGreaterThan(before);
  }
  await built.click();
  const pane = page.getByRole('region', { name: 'Preview' });
  await expect(pane.locator('iframe.base-card')).toBeVisible({ timeout: 60_000 });
  return pane;
}

/** The brand's blue as a 2 px ring: 6.5:1 on white, 6.3:1 on the page. */
const RING = /rgb\(0, 88, 204\) 0px 0px 0px 2px/;

/** Tabs, up to `presses` times, to an element matching `selector`, and expects the ring on it with no outline; a card's ring eases in. */
async function expectRingByTab(page: Page, selector: string, what: string, presses = 24) {
  const focused = () => page.evaluate((s) => !!document.activeElement?.matches(s), selector);
  for (let i = 0; i < presses && !(await focused()); i++) await page.keyboard.press('Tab');
  expect(await focused(), `${what} reached by Tab`).toBe(true);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow), { message: `${what}’s ring` }).toMatch(RING);
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('none');
}

const PAGES: [string, string][] = [
  ['', 'Home'],
  ['/projects', 'Projects'],
  ['/templates', 'Templates'],
  ['/connectors', 'Connectors'],
  ['/automations', 'Automations'],
  ['/settings', 'Settings'],
  ['/profile', 'Profile'],
  ['/account', 'Account'],
  ['/notifications', 'Notifications'],
  ['/admin/users', 'Users'],
  ['/admin/analytics', 'Analytics'],
  ['/admin/billing', 'Billing'],
  ['/admin/memory', 'Memory'],
  ['/admin/organization', 'Organization'],
];

/** Holds every platform read for `ms`, so waits stay on screen long enough to look at. */
const slowPlatform = (page: Page, ms: number) =>
  page.route(/api\.iblai\.app|\/dm\/api\//, async (route) => {
    await new Promise((r) => setTimeout(r, ms));
    await route.continue().catch(() => undefined);
  });

test.describe('look journey', () => {
  test('LOOK-01 · a page that is loading shows a skeleton or the spinner, never words', async ({ page }) => {
    await slowPlatform(page, 2_500);
    await page.goto(`${appHost}/projects`);
    await expect(page.locator('[data-slot="skeleton"]').first()).toBeVisible({ timeout: 30_000 });
    expect(await visibleText(page)).not.toMatch(LOADING_WORDS);
  });

  test('LOOK-02 · a button that waits keeps its label and spins', async ({ page }) => {
    await page.route(/\/projects\/\?.*offset=/, async (route) => {
      await new Promise((r) => setTimeout(r, 3_000));
      await route.continue();
    });
    await page.goto(`${appHost}/projects`);
    const more = page.getByRole('button', { name: /Show more/ });
    await expect(more).toBeVisible({ timeout: 60_000 });
    await more.click();
    await expect(more).toBeDisabled();
    await expect(more).toContainText('Show more');
    await expect(more.locator('svg.motion-safe\\:animate-spin')).toHaveCount(1);
  });

  test('LOOK-03 · a wait is announced to screen readers', async ({ page }) => {
    await slowPlatform(page, 2_500);
    await page.goto(`${root}/start`);
    await expect(page.locator('output[aria-live="polite"]').first()).toBeAttached({ timeout: 30_000 });
  });

  test('LOOK-04 · a wait that carries information shows no visible words', async ({ page }) => {
    for (const [path] of PAGES.slice(0, 3)) {
      await page.goto(`${appHost}${path}`);
      await page.waitForTimeout(1_000);
      expect(await visibleText(page), path || '/').not.toMatch(LOADING_WORDS);
    }
  });

  test('LOOK-05 · with reduced motion nothing spins or rises', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(appHost);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll('#main-content *')].filter((el) => {
        const s = getComputedStyle(el);
        return s.animationName !== 'none' && s.animationDuration !== '0s';
      }).length,
    );
    expect(moving).toBe(0);
  });

  test('LOOK-06 · Home and the landing page open on a centred prompt with the glow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const url of [appHost, `${root}/`]) {
      await page.goto(url);
      const box = page.getByLabel('What do you want to build?');
      await expect(box).toBeVisible({ timeout: 30_000 });
      const form = (await box.locator('xpath=ancestor::form').boundingBox())!;
      const main = (await page.locator('#main-content').boundingBox())!;
      expect(Math.abs(form.x + form.width / 2 - (main.x + main.width / 2))).toBeLessThan(4);
      await expect(page.locator('.base-glow').first()).toBeAttached();
    }
  });

  test('LOOK-07 · the focused composer takes the gradient border and the gradient Start button', async ({ page }) => {
    await page.goto(appHost);
    const box = page.getByLabel('What do you want to build?');
    await box.focus();
    const ring = box.locator('xpath=ancestor::form');
    await expect.poll(() => ring.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
    expect(await page.getByRole('button', { name: 'Start building' }).evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
  });

  test('LOOK-08 · a template card lifts the same for pointer and keyboard', async ({ page }) => {
    await page.goto(`${appHost}/templates`);
    const card = page.locator('#main-content').getByRole('listitem').getByRole('button').first();
    await expect(card).toBeVisible({ timeout: 30_000 });
    const lift = () => card.evaluate((el) => getComputedStyle(el).transform);
    await card.hover();
    await expect.poll(lift).toMatch(/matrix\(1, 0, 0, 1, 0, -1\)/);
    const hovered = await lift();
    await page.mouse.move(0, 0);
    await card.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect.poll(lift).toBe(hovered);
  });

  test('LOOK-09 · at 412 px Home and the landing page fit, and every control is reachable', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    for (const url of [appHost, `${root}/`]) {
      await page.goto(url);
      await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.getByRole('button', { name: 'Start building' }).scrollIntoViewIfNeeded();
      await expect(page.getByRole('button', { name: 'Start building' })).toBeInViewport();
    }
  });

  test('LOOK-10 · Base’s cards share one radius and border, and headers start on the top bar’s line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const styles = new Set<string>();
    for (const path of ['/templates', '/projects']) {
      await page.goto(`${appHost}${path}`);
      await expect(page.locator('.base-card').first()).toBeVisible({ timeout: 60_000 });
      styles.add(await page.locator('.base-card').first().evaluate((el) => `${getComputedStyle(el).borderRadius} ${getComputedStyle(el).borderTopWidth}`));
      const [bar, start] = await page.evaluate(() => [
        Math.round(document.querySelector('header button')!.getBoundingClientRect().left),
        Math.round(document.querySelector('#main-content [data-slot="page-header"]')!.firstElementChild!.firstElementChild!.firstElementChild!.getBoundingClientRect().left),
      ]);
      expect(start, path).toBe(bar);
    }
    expect(styles.size).toBe(1);
  });

  test('LOOK-11 · Search opens rising in', async ({ page }) => {
    await page.goto(appHost);
    await page.locator('[data-sidebar="sidebar"]').first().getByRole('button', { name: 'Search', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Search projects' });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((el) => el.classList.contains('base-rise'))).toBe(true);
  });

  test('LOOK-12 · an empty state carries an icon tile, a title and one action', async ({ page, browser, browserName }) => {
    await page.goto(`${appHost}/templates`);
    await page.getByRole('searchbox', { name: 'Search templates' }).fill('zzz-e2e');
    const empty = page.getByText('No template matches.').locator('xpath=..');
    await expect(empty.locator('svg').first()).toBeVisible();
    await expect(empty.getByRole('button', { name: 'Clear filters' })).toBeVisible();
    // A project that isn't on the platform: the way back to the projects.
    await page.goto(`${appHost}/projects/999999999`);
    const missing = page.getByText('This project isn’t on this platform.').locator('xpath=..');
    await expect(missing.locator('svg').first()).toBeVisible({ timeout: 30_000 });
    await missing.getByRole('link', { name: 'Go to your projects' }).click();
    await expect(page).toHaveURL(/\/projects$/);
    // The notice a member meets on every page: the way to a platform where they are an admin.
    await asMember(browser, browserName, async (member) => {
      await member.goto(`${appHost}/templates`);
      const notice = member.getByRole('heading', { name: 'Building here needs an admin' }).locator('xpath=..');
      await expect(notice.locator('svg').first()).toBeVisible({ timeout: 30_000 });
      const [chooser] = await Promise.all([member.waitForEvent('popup'), notice.getByRole('button', { name: 'Choose a platform' }).click()]);
      expect(new URL(chooser.url()).searchParams.get('action')).toBe('switch-tenant');
    });
  });

  test('LOOK-13 · every signed-in page’s header has the gradient tile, its title and a line of purpose', async ({ page }) => {
    test.setTimeout(PAGES.length * 45_000); // one walk over every page
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [path, title] of PAGES.slice(1)) {
      await page.goto(`${appHost}${path}`);
      const h1 = page.locator('#main-content h1').first();
      await expect(h1, path).toContainText(title, { timeout: 60_000 });
      const header = h1.locator('xpath=ancestor::div[@data-slot="page-header"]');
      expect(await header.locator('span').first().evaluate((el) => getComputedStyle(el).backgroundImage), path).toContain('linear-gradient');
      await expect(header.locator('p').first(), path).not.toBeEmpty();
    }
  });

  test('LOOK-14 · every signed-in page fades in; the glow is Home’s alone (spec 006 DENSE-09)', async ({ page }) => {
    test.setTimeout(PAGES.length * 45_000); // one walk over every page
    for (const [path] of PAGES) {
      await page.goto(`${appHost}${path}`);
      await expect(page.locator('#main-content .base-fade').first(), path || '/').toBeAttached({ timeout: 30_000 });
      await expect(page.locator('#main-content .base-glow'), path || '/').toHaveCount(path ? 0 : 1);
    }
  });

  test('LOOK-15 · an SDK panel sits full width under the header with no card of Base’s around it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${appHost}/admin/analytics`);
    await expect(page.locator('#main-content h1')).toContainText('Analytics', { timeout: 30_000 });
    expect(await page.locator('#main-content .base-card').count()).toBe(0);
  });

  test('LOOK-16 · a project’s preview and versions use Base’s card; the chat keeps the SDK’s look', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await openBuiltProject(page);
    expect(await page.getByRole('region', { name: 'Chat' }).locator('.base-card').count()).toBe(0);
  });

  test('LOOK-17 · the not-found and refused pages carry the landing’s glow and the gradient way back', async ({ page }) => {
    for (const url of [`${appHost}/e2e-no-such-page`, `${root}/platform/main`]) {
      await page.goto(url);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('.base-glow').first()).toBeAttached();
      const back = page.getByRole('link').last();
      expect(await back.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
    }
  });

  test('LOOK-18 · a row or card under keyboard focus wears the brand’s ring, never a tint alone', async ({ page }) => {
    test.setTimeout(4 * 60_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    // A project row.
    await page.goto(`${appHost}/projects`);
    const list = page.getByRole('region', { name: 'On this platform' });
    await expect(list.getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Shared with me' }).focus();
    await expectRingByTab(page, '[aria-labelledby="projects-list"] a', 'a project row');
    // A search result.
    await navItem(page, 'Search').click();
    const dialog = page.getByRole('dialog', { name: 'Search projects' });
    await dialog.getByRole('searchbox').fill('E2E');
    await expect(dialog.getByRole('link').first()).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole('searchbox').focus();
    await expectRingByTab(page, '[role="dialog"] li a', 'a search result');
    await page.keyboard.press('Escape');
    // A template card.
    await page.goto(`${appHost}/templates`);
    await page.getByRole('searchbox', { name: 'Search templates' }).focus();
    await expectRingByTab(page, '#main-content li > button', 'a template card');
    // A platform on /start, shown to an admin of several.
    await settleAuth(page);
    await platformsAre(page, [
      { key: platformKey, platform_name: 'The test platform', is_admin: true },
      { key: 'e2e-second-platform', platform_name: 'A second platform', is_admin: true },
    ]);
    await page.goto(`${root}/start`);
    await expect(page.getByRole('heading', { name: 'Which platform do you build on?' })).toBeVisible({ timeout: 60_000 });
    await expectRingByTab(page, 'main li > button', 'a platform on /start');
  });

  test('LOOK-19 · a project’s rows start on the title’s line and end with the top bar’s last control', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBuiltProject(page);
    await expect(page.locator('#chat-input-textarea').filter({ visible: true })).toBeVisible({ timeout: 60_000 });
    /** What is painted: the title, the top bar's ends, the chat's frame and the Preview pane's rows. */
    const edges = () =>
      page.evaluate(() => {
        const left = (el: Element | null | undefined) => (el ? Math.round(el.getBoundingClientRect().left) : null);
        const right = (el: Element | null | undefined) => (el ? Math.round(el.getBoundingClientRect().right) : null);
        const bar = [...document.querySelectorAll('header button')];
        const chat = document.querySelector('[aria-label="Chat"]')!;
        // The chat's frame as painted: the outermost box with a border inside the Chat region (BUILD-24).
        let frame: Element | null = null;
        for (let e: Element | null = document.querySelector('#chat-input-textarea'); e && e !== chat; e = e.parentElement)
          if (parseFloat(getComputedStyle(e).borderLeftWidth) > 0) frame = e;
        const pane = document.querySelector('[aria-label="Preview"]')!;
        const version = [...pane.querySelectorAll('*')].find((e) => e.children.length === 0 && /^Version \d+$/.test((e.textContent ?? '').trim()));
        const shown = [...pane.querySelectorAll('.base-card, iframe')].filter((e) => e.getClientRects().length).at(-1);
        return {
          title: left(document.querySelector('#main-content h1')),
          barStart: left(bar[0]),
          barEnd: right(bar.at(-1)),
          chat: left(frame),
          version: left(version),
          toolbar: left(pane.querySelector('fieldset')),
          shown: [left(shown), right(shown)],
          publish: right([...pane.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Publish')),
        };
      });
    const wide = await edges();
    expect(wide.title, 'the title on the top bar’s first control').toBe(wide.barStart);
    expect(wide.chat, 'the chat’s frame on the title’s line').toBe(wide.title);
    expect([wide.toolbar, wide.shown[0]], 'the Preview’s rows on one line').toEqual([wide.version, wide.version]);
    expect([wide.shown[1], wide.publish], 'the Preview’s rows end with the top bar').toEqual([wide.barEnd, wide.barEnd]);

    await page.setViewportSize({ width: 412, height: 915 });
    await page.getByRole('tablist', { name: 'Chat and preview' }).getByRole('tab', { name: 'Preview' }).click();
    await expect(page.getByRole('region', { name: 'Preview' }).locator('fieldset')).toBeVisible();
    const narrow = await edges();
    expect([narrow.version, narrow.toolbar, narrow.shown[0]], 'at 412 px, the Preview’s rows on the title’s line').toEqual([narrow.title, narrow.title, narrow.title]);
    expect([narrow.shown[1], narrow.publish], 'at 412 px, they end with the top bar').toEqual([narrow.barEnd, narrow.barEnd]);
  });

  test('LOOK-20 · a project’s address that shows no project is still titled for it', async ({ page, browser, browserName }) => {
    await page.goto(`${appHost}/projects/999999999`);
    await expect(page.getByText('This project isn’t on this platform.')).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveTitle('Project not found · Base');
    await asMember(browser, browserName, async (member) => {
      await member.goto(`${appHost}/projects/999999999`);
      await expect(member.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
      await expect(member).toHaveTitle('Project · Base');
    });
  });

  test('LOOK-21 · Settings’ audit log starts on the header’s line, at 1440 and at 412 px', async ({ page }) => {
    /** What is painted: the header's first edge, and the panel's outermost bordered boxes that span the page (its filters, its table). */
    const edges = () =>
      page.evaluate(() => {
        const header = document.querySelector('#main-content [data-slot="page-header"]')!;
        const section = document.querySelector('#main-content section')!;
        const half = section.getBoundingClientRect().width / 2;
        const bordered = [...section.querySelectorAll('*')].filter(
          (el) => el.getBoundingClientRect().width > half && parseFloat(getComputedStyle(el).borderLeftWidth) > 0,
        );
        const outer = bordered.filter((el) => !bordered.some((other) => other !== el && other.contains(el)));
        return {
          start: Math.round(header.firstElementChild!.firstElementChild!.firstElementChild!.getBoundingClientRect().left),
          boxes: [...new Set(outer.map((el) => Math.round(el.getBoundingClientRect().left)))],
        };
      });
    for (const width of [1440, 412]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${appHost}/settings/audit`);
      await expect(page.getByRole('button', { name: /Pick a Date Range/ })).toBeVisible({ timeout: 60_000 });
      const { start, boxes } = await edges();
      expect(boxes, `at ${width} px, the panel’s boxes on the header’s line`).toEqual([start]);
    }
  });
});
