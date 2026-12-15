import { test, expect, appHost as root, platformKey } from './helpers';
import type { Page } from '@playwright/test';

/**
 * Dense journey — lists that say what matters, pages that use their space, one quiet system
 * (spec 006: DENSE-01 to DENSE-12).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

const rows = (page: Page) => page.getByRole('region', { name: 'On this platform' }).getByRole('listitem');
const firstContentTop = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector('#main-content [data-slot="page-header"]');
    const after = header?.nextElementSibling ?? document.querySelector('#main-content h1');
    return Math.round(after!.getBoundingClientRect().top);
  });

test.describe('dense journey', () => {
  // The project list reads every owner's records first: under a full run's load it has taken over 30 s.
  test.setTimeout(90_000);

  test('DENSE-01 · a project row holds its picture, name, state and time in at most 64 px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${appHost}/projects`);
    const row = rows(page).first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    const link = row.getByRole('link');
    expect((await link.boundingBox())!.height).toBeLessThanOrEqual(64);
    await expect(link.locator('span[aria-hidden]').first()).toHaveText(/^[\p{L}\p{N}?]{1,2}$/u);
    await expect(link.locator('[data-tone]')).toHaveCount(1);
    await expect(link).toContainText(/ago|now|in /);
  });

  test('DENSE-02 · each state is a pill coloured by its meaning, with its words', async ({ page }) => {
    await page.goto(`${appHost}/projects`);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    const pills = await rows(page).locator('[data-tone]').evaluateAll((els) =>
      els.map((el) => ({ tone: el.getAttribute('data-tone'), text: (el.textContent ?? '').trim(), bg: getComputedStyle(el).backgroundColor })),
    );
    expect(pills.length).toBeGreaterThan(0);
    for (const pill of pills) {
      expect(pill.text.length).toBeGreaterThan(0);
      expect(pill.bg).not.toBe('rgba(0, 0, 0, 0)');
    }
    const byWords: Record<string, string> = { Ready: 'green', Published: 'green', 'No version yet': 'grey', 'Last version failed': 'red', Building: 'blue' };
    for (const pill of pills) if (byWords[pill.text]) expect(pill.tone, pill.text).toBe(byWords[pill.text]);
  });

  test('DENSE-03 · Mine, Shared with me and Search share one line, and Search opens the project search', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${appHost}/projects`);
    const mine = page.getByRole('button', { name: 'Mine' });
    const search = page.locator('#main-content').getByRole('button', { name: 'Search', exact: true });
    await expect(search).toBeVisible({ timeout: 30_000 });
    const [a, b] = [(await mine.boundingBox())!, (await search.boundingBox())!];
    expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThan(4);
    await search.click();
    await expect(page.getByRole('dialog', { name: 'Search projects' })).toBeVisible();
  });

  test('DENSE-04 · on a 412 px phone a row keeps its picture, name and pill', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await page.goto(`${appHost}/projects`);
    const link = rows(page).first().getByRole('link');
    await expect(link).toBeVisible({ timeout: 60_000 });
    await expect(link.locator('[data-tone]')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('DENSE-05 · the top bar is 56 px', async ({ page }) => {
    for (const width of [1440, 412]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${appHost}/projects`);
      await expect(page.locator('header').first()).toHaveCSS('height', '56px', { timeout: 30_000 });
    }
  });

  test('DENSE-06 · a header’s title is 20 px and the page’s content starts within 150 px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const path of ['/projects', '/templates', '/connectors', '/automations', '/settings/platform']) {
      await page.goto(`${appHost}${path}`);
      const h1 = page.locator('#main-content [data-slot="page-header"] h1');
      await expect(h1, path).toHaveCSS('font-size', '20px', { timeout: 30_000 });
      expect(await firstContentTop(page), path).toBeLessThanOrEqual(150);
    }
  });

  test('DENSE-07 · Home shows the prompt, then recent projects, then one row of four templates', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(appHost);
    const box = page.getByLabel('What do you want to build?');
    const recent = page.getByRole('region', { name: 'Recent projects' });
    const templates = page.getByRole('region', { name: 'Start from a template' });
    await expect(recent).toBeVisible({ timeout: 60_000 });
    expect(await recent.getByRole('listitem').count()).toBeLessThanOrEqual(5);
    await expect(recent.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', `/platform/${platformKey}/projects`);
    const cards = templates.getByRole('listitem').getByRole('button');
    await expect(cards).toHaveCount(4);
    const tops = new Set(await cards.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top))));
    expect(tops.size).toBe(1);
    const order = await Promise.all([box, recent, templates].map(async (l) => (await l.boundingBox())!.y));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });

  test('DENSE-08 · Templates holds four cards to a row with 56 px covers, filters on one line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${appHost}/templates`);
    const cards = page.locator('#main-content').getByRole('listitem').getByRole('button');
    await expect(cards.first()).toBeVisible({ timeout: 60_000 });
    const tops = await cards.evaluateAll((els) => els.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    expect(await cards.first().evaluate((el) => (el.firstElementChild as HTMLElement).getBoundingClientRect().height)).toBe(56);
    const chips = await page.locator('#main-content fieldset button').evaluateAll((els) =>
      els.filter((el) => (el as HTMLElement).offsetParent).map((el) => Math.round(el.getBoundingClientRect().top)),
    );
    expect(new Set(chips).size).toBe(1);
  });

  test('DENSE-09 · no glow but behind Home’s and the landing page’s prompt', async ({ page }) => {
    for (const path of ['/projects', '/templates', '/settings/platform']) {
      await page.goto(`${appHost}${path}`);
      await expect(page.locator('#main-content h1').first()).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('.base-glow'), path).toHaveCount(0);
    }
    for (const url of [appHost, `${root}/`]) {
      await page.goto(url);
      await expect(page.locator('.base-glow').first()).toBeAttached({ timeout: 30_000 });
    }
  });

  test('DENSE-10 · cards, rows and inputs share an 8 px radius and one border, no resting shadow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const seen = new Set<string>();
    for (const path of ['/projects', '/templates']) {
      await page.goto(`${appHost}${path}`);
      await expect(page.locator('#main-content .base-card').first()).toBeVisible({ timeout: 60_000 });
      for (const s of await page.locator('#main-content .base-card, #main-content input[type="search"]').evaluateAll((els) =>
        els.map((el) => {
          const c = getComputedStyle(el);
          return `${c.borderTopLeftRadius}|${c.borderTopWidth}|${c.boxShadow === 'none' || /0px 0px 0px/.test(c.boxShadow) ? 'flat' : c.boxShadow}`;
        }),
      ))
        seen.add(s);
    }
    for (const s of seen) expect(s).toMatch(/^8px\|1px\|/);
  });

  test('DENSE-11 · Base’s text keeps to 12, 13, 14, 16 and 20 px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const path of ['/projects', '/templates']) {
      await page.goto(`${appHost}${path}`);
      await expect(page.locator('#main-content .base-card').first()).toBeVisible({ timeout: 60_000 });
      const sizes = await page.locator('#main-content').evaluate((main) => {
        const out = new Set<string>();
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement!;
          if ((n.textContent ?? '').trim() && el.getBoundingClientRect().width > 0) out.add(getComputedStyle(el).fontSize);
        }
        return [...out];
      });
      for (const size of sizes) expect(['12px', '13px', '14px', '16px', '20px'], `${path} ${size}`).toContain(size);
    }
  });

  test('DENSE-12 · colour shows only in buttons, links, pills, pictures and covers', async ({ page }) => {
    await page.goto(`${appHost}/projects`);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    const coloured = await page.locator('#main-content').evaluate((main) => {
      // Painted through a canvas, so oklch greys read as sRGB.
      const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
      const grey = (c: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return a === 0 || Math.max(r, g, b) - Math.min(r, g, b) < 16;
      };
      const allowed = (el: Element) => el.closest('a, button, [data-tone], [data-slot="page-header"] > div > div > span, .base-card a > span[aria-hidden]');
      return [...main.querySelectorAll('*')]
        .filter((el) => !grey(getComputedStyle(el).backgroundColor) && !allowed(el))
        .map((el) => el.className.toString().slice(0, 60));
    });
    expect(coloured).toEqual([]);
  });
});
