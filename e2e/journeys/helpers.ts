import { expect, test as base, type Page } from '@playwright/test';

export const appHost = process.env.APP_HOST || 'http://localhost:3000';
/** Base is multi-org: signed-in pages live under /platform/<key>/ (pnpm e2e:accounts writes the key). */
export const platformKey = process.env.PLAYWRIGHT_PLATFORM ?? '';
const platformHost = `${appHost}/platform/${platformKey}`;

/**
 * auth.setup.ts saves each session after the SDK's one-time re-auth round trip,
 * so a journey's first load only pays the service-worker reload: wait for the
 * worker to take control, then for the URL to hold still.
 */
export async function settleAuth(page: Page) {
  await page.goto(`${platformHost}/profile`);
  await page.waitForFunction(() => !!(localStorage.getItem('axd_token') || localStorage.getItem('dm_token')), {
    timeout: 30_000,
  });
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, { timeout: 5_000 }).catch(() => {});
  const deadline = Date.now() + 15_000;
  let last = page.url();
  let stableSince = Date.now();
  while (Date.now() < deadline) {
    await page.waitForTimeout(250);
    const now = page.url();
    if (now !== last || !now.startsWith(appHost)) {
      last = now;
      stableSince = Date.now();
    } else if (Date.now() - stableSince > 2_000) {
      return;
    }
  }
}

/** A row of the SDK sidebar, which renders its items as buttons; inside the drawer on a phone. */
export const navItem = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name, exact: true });

/** What React logs in development when a component calls its hooks out of order. */
const HOOKS_OUT_OF_ORDER = /Expected static flag was missing|change in the order of Hooks|Rendered (more|fewer) hooks than/;

/** Every journey test starts on a settled, signed-in platform page, and fails if a page broke the rules of hooks. */
export const test = base.extend<{ unrouted: void; hooksInOrder: void; settled: void }>({
  // A route still reading when its test ends would fail the next test in the worker.
  unrouted: [
    async ({ page }, use) => {
      await use();
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    },
    { auto: true },
  ],
  hooksInOrder: [
    async ({ page }, use) => {
      const seen: string[] = [];
      const note = (text: string) => {
        if (HOOKS_OUT_OF_ORDER.test(text)) seen.push(`${new URL(page.url()).pathname.replace(/\/platform\/[^/]+/, '/platform/<key>')}: ${text.slice(0, 160)}`);
      };
      page.on('console', (message) => message.type() === 'error' && note(message.text()));
      page.on('pageerror', (error) => note(error.message));
      await use();
      expect(seen, 'React reported hooks called out of order').toEqual([]);
    },
    { auto: true },
  ],
  settled: [
    async ({ page }, use) => {
      await settleAuth(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
