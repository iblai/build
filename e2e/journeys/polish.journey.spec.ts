import { test, expect, appHost as root, platformKey } from './helpers';
import type { Locator, Page } from '@playwright/test';

/**
 * Polish journey — one navigation per destination, a named top bar, headers with presence, a glow
 * without rings, readable buttons, told-apart templates, row-shaped placeholders and balanced
 * headlines (spec 005: POLISH-01 to POLISH-10).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

const sidebar = (page: Page) => page.locator('[data-sidebar="sidebar"]').first();
const SETTINGS = ['Platform', 'Members’ credit limits', 'Base’s agent', 'Audit log'];

/** The sidebar's link and button names, in order. */
const names = (scope: Locator) =>
  scope.evaluate((el) => [...el.querySelectorAll('a, button')].map((n) => (n.textContent ?? '').trim()).filter(Boolean));

/** WCAG contrast of two sRGB colours. */
function contrast(a: number[], b: number[]) {
  const lum = ([r, g, bl]: number[]) => {
    const c = [r, g, bl].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A button's text colour and every colour its background holds (gradient stops included), as sRGB, painted by the browser. */
const paint = (button: Locator) =>
  button.evaluate((el) => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    const srgb = (css: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const s = getComputedStyle(el);
    const colours = /(?:rgba?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}/gi;
    const backs = s.backgroundImage !== 'none' ? (s.backgroundImage.match(colours) ?? []) : [s.backgroundColor];
    return { text: srgb(s.color), backs: backs.map(srgb) };
  });

async function readable(button: Locator) {
  const { text, backs } = await paint(button);
  expect(backs.length).toBeGreaterThan(0);
  for (const back of backs) expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5);
}

/** The SDK marks the open sidebar row by its tint alone (spec 005 Follow-ups). */
const OPEN_ROW = 'rgb(238, 246, 252)';

test.describe('polish journey', () => {
  test('POLISH-01 · the sidebar lists each destination once, the footer as the OS has it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(appHost);
    await sidebar(page).getByRole('button', { name: 'Settings' }).click();
    for (const name of SETTINGS) await expect(sidebar(page).getByRole('button', { name, exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(sidebar(page).getByText('Management', { exact: true })).toBeVisible();
    const all = await names(sidebar(page));
    for (const gone of ['People', 'API keys', 'Domains']) expect(all).not.toContain(gone);
    expect(all.filter((n, i) => all.indexOf(n) !== i)).toEqual([]);
  });

  test('POLISH-02 · a Settings section shows alone, its sections listed only in the sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${appHost}/settings/platform`);
    await expect(page.getByRole('region', { name: 'Platform', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(sidebar(page).getByRole('button', { name: 'Platform', exact: true })).toHaveCSS('background-color', OPEN_ROW);
    await expect(page.locator('#main-content nav, #main-content [role="tablist"]')).toHaveCount(0);
    await expect(page.locator('#main-content').getByText('Management', { exact: true })).toHaveCount(0);
  });

  test('POLISH-03 · on a 412 px phone the sheet holds the same rows, none twice', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await page.goto(appHost);
    await page.locator('header').getByRole('button').first().click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Settings' }).click();
    for (const name of SETTINGS) await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible();
    const all = await names(sheet);
    expect(all.filter((n, i) => all.indexOf(n) !== i)).toEqual([]);
  });

  test('POLISH-04 · the top bar names the platform and the page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [path, title] of [['/projects', 'Projects'], ['/templates', 'Templates'], ['/settings/audit', 'Settings']]) {
      await page.goto(`${appHost}${path}`);
      const trail = page.getByRole('navigation', { name: 'Where you are' });
      await expect(trail.locator('[aria-current="page"]'), path).toHaveText(title, { timeout: 30_000 });
      await expect(trail.getByRole('link')).toHaveAttribute('href', `/platform/${platformKey}`);
    }
    // The avatar's initials wait on the SDK (spec 005 Follow-ups).
  });

  test('POLISH-05 · a page header’s title is the largest text above the content, at least 20 px', async ({ page }) => {
    for (const width of [1440, 412]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${appHost}/templates`);
      const header = page.locator('#main-content [data-slot="page-header"]');
      const [title, line] = await Promise.all([
        header.locator('h1').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
        header.locator('p').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
      ]);
      expect(title).toBeGreaterThanOrEqual(20);
      expect(title).toBeGreaterThan(line);
    }
  });

  test('POLISH-06 · the glow behind Home’s prompt has no bands', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(appHost);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    const main = (await page.locator('#main-content').boundingBox())!;
    const x = Math.round(main.x + main.width * 0.2);
    // Only the glow itself: the column stops above the prompt's white card.
    const box = (await page.getByLabel('What do you want to build?').locator('xpath=ancestor::form').boundingBox())!;
    const height = Math.min(180, Math.floor(box.y - main.y) - 2);
    const shot = await page.screenshot({ clip: { x, y: main.y, width: 1, height } });
    // The longest run of one colour down the glow: a band shows as a long flat step.
    const longest = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, img.width, img.height).data;
      let best = 0;
      let run = 0;
      for (let y = 1; y < img.height; y++) {
        const i = y * img.width * 4;
        const j = (y - 1) * img.width * 4;
        run = d[i] === d[j] && d[i + 1] === d[j + 1] && d[i + 2] === d[j + 2] ? run + 1 : 0;
        best = Math.max(best, run);
      }
      return best;
    }, shot.toString('base64'));
    expect(longest).toBeLessThanOrEqual(24);
  });

  test('POLISH-07 · primary buttons hold their text at 4.5:1 across their whole background', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(appHost);
    await readable(page.getByRole('button', { name: 'Start building' }));
    await page.goto(`${appHost}/projects`);
    await readable(page.locator('#main-content').getByRole('link', { name: 'New project' }).first());
    await page.goto(`${root}/`);
    const back = page.locator('header').getByRole('link').or(page.locator('header').getByRole('button')).last();
    await expect(back).toBeVisible();
    await readable(back);
    expect(await back.evaluate((el) => getComputedStyle(el).borderTopColor)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  });

  test('POLISH-08 · each template has a cover of its own', async ({ page }) => {
    await page.goto(`${appHost}/templates`);
    const cards = page.locator('#main-content').getByRole('listitem').getByRole('button');
    await expect(cards.first()).toBeVisible({ timeout: 30_000 });
    const covers = await cards.evaluateAll((els) => els.map((el) => getComputedStyle(el.firstElementChild!).backgroundImage));
    expect(covers.length).toBeGreaterThan(1);
    for (const cover of covers) expect(cover).toContain('linear-gradient');
    expect(new Set(covers).size).toBe(covers.length);
  });

  test('POLISH-09 · a loading list’s placeholders are the shape and height of its rows', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route(/\/projects\/\?/, async (route) => {
      await new Promise((r) => setTimeout(r, 2_500));
      await route.continue().catch(() => undefined);
    });
    await page.goto(`${appHost}/projects`);
    const placeholder = page.locator('#main-content .base-card:has([data-slot="skeleton"]) > div').first();
    await expect(placeholder).toBeVisible({ timeout: 30_000 });
    expect(await placeholder.locator('[data-slot="skeleton"]').count()).toBe(3);
    const held = (await placeholder.boundingBox())!.height;
    const row = page.getByRole('region', { name: 'On this platform' }).getByRole('link').first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    expect(Math.abs((await row.boundingBox())!.height - held)).toBeLessThanOrEqual(8);
  });

  test('POLISH-10 · the landing headline leaves no word alone on a line', async ({ page }) => {
    for (const width of [1440, 1024, 412]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${root}/`);
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible({ timeout: 30_000 });
      const perLine = await h1.evaluate((el) => {
        const lines = new Map<number, number>();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const text = n.textContent ?? '';
          for (const m of text.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(n, m.index!);
            range.setEnd(n, m.index! + m[0].length);
            const top = Math.round(range.getBoundingClientRect().top);
            lines.set(top, (lines.get(top) ?? 0) + 1);
          }
        }
        return [...lines.values()];
      });
      expect(Math.min(...perLine), `${width} px`).toBeGreaterThanOrEqual(2);
    }
  });
});
