import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** The brand's Text Secondary on white and on the page, 4.39:1 and 4.24:1: kept until BRAND.md and the SDK's theme change it (spec 001's follow-up). */
const KEPT = { fgColor: '#717985', bgColors: ['#ffffff', '#fafbfc'] };

const kept = (data: unknown) => {
  const colors = data as { fgColor?: string; bgColor?: string } | null;
  return colors?.fgColor === KEPT.fgColor && KEPT.bgColors.includes(colors.bgColor ?? '');
};

/** axe (WCAG 2.0 to 2.2, A and AA) over Base's own markup in `include`, once its animations have ended (spec 002 SC-006). */
export async function expectAxeClean(page: Page, include: string | string[]) {
  const selectors = [include].flat();
  // A page's title can come before its markup.
  for (const selector of selectors) await expect(page.locator(selector).first(), `${selector}, for axe`).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
  const axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  for (const selector of selectors) axe.include(selector);
  const { violations } = await axe.analyze();
  const found = violations.flatMap((rule) =>
    rule.nodes
      .filter((node) => !(rule.id === 'color-contrast' && node.any.some((check) => kept(check.data))))
      .map((node) => `${rule.id}: ${node.target.join(' ')}`),
  );
  expect(found, `axe in ${include}`).toEqual([]);
}

/** SC-006 for a page: axe clean in Base's markup at the test's width and at 412 px, where nothing scrolls sideways. */
export async function expectSoundAt412(page: Page, include: string | string[]) {
  await expectAxeClean(page, include);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 412, height: 915 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expectAxeClean(page, include);
  await page.setViewportSize(size);
}
