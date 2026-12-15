import { test as setup, type Page } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { submitLogin } from './login';
import { setOnboarded } from './journeys/build-helpers';

dotenv.config({ path: path.resolve(__dirname, '.env.development') });

const APP_HOST = process.env.APP_HOST || 'http://localhost:3000';
const AUTH_DIR = 'playwright/.auth';

setup.setTimeout(120_000);

export async function signIn(page: Page, email: string, password: string, file: string) {
  // `/` is Base's public landing page; `/start` needs a session, so it sends a visitor to sign in.
  await page.goto(`${APP_HOST}/start`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  // AuthProvider sends a signed-out visitor to the login page.
  await page.waitForURL((url) => !url.href.startsWith(APP_HOST), { timeout: 60_000 });

  const passwordBox = await submitLogin(page, email, password);

  try {
    await page.waitForURL((url) => url.href.startsWith(APP_HOST), { timeout: 60_000 });
  } catch {
    const refused =
      (await passwordBox.isVisible().catch(() => false)) ||
      (await page.getByText(/invalid|incorrect|wrong|not match/i).first().isVisible().catch(() => false));
    if (refused) {
      throw new Error(
        `Sign-in refused for ${email}. If pnpm e2e:accounts just created this account, the platform ` +
          'did not store its password: ask your ibl.ai operator to let the user API set passwords.',
      );
    }
    const { origin, pathname } = new URL(page.url());
    throw new Error(
      `Sign-in did not return to ${APP_HOST} (stopped at ${origin}${pathname}). Add ${APP_HOST} to the ` +
        "organization's allowed redirect origins: /iblai-vibe-connect does, or ask your ibl.ai operator.",
    );
  }
  const signedIn = () => !!(localStorage.getItem('axd_token') || localStorage.getItem('dm_token'));
  await page.waitForFunction(signedIn, { timeout: 30_000 });
  // The SDK makes one re-auth round trip through the login host a few seconds
  // after a session's first load; a state saved after it never makes another.
  const left = await page.waitForURL((url) => !url.href.startsWith(APP_HOST), { timeout: 20_000 }).then(() => true, () => false);
  if (left) {
    await page.waitForURL((url) => url.href.startsWith(APP_HOST) && url.pathname === '/start', { timeout: 60_000 });
    await page.waitForFunction(signedIn, { timeout: 30_000 });
  }
  // Onboarding asks once; the shared accounts have answered (the onboarding journey resets its own).
  await setOnboarded(page, true);
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  await page.context().storageState({ path: `${AUTH_DIR}/${file}` });
}

setup('authenticate', async ({ page }) => {
  const email = process.env.PLAYWRIGHT_USERNAME || '';
  const password = process.env.PLAYWRIGHT_PASSWORD || '';
  if (!email || !password) {
    throw new Error(
      'PLAYWRIGHT_USERNAME and PLAYWRIGHT_PASSWORD must be set in e2e/.env.development: run pnpm e2e:accounts',
    );
  }
  // Keyed by project name (setup-chromium, …): the journeys and scripts/capture-screenshots.mjs read it.
  await signIn(page, email, password, `user-${setup.info().project.name}.json`);
});

setup('authenticate the member', async ({ page, browserName }) => {
  const email = process.env.PLAYWRIGHT_MEMBER_USERNAME || '';
  const password = process.env.PLAYWRIGHT_MEMBER_PASSWORD || '';
  setup.skip(!email || !password, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  await signIn(page, email, password, `member-${browserName}.json`);
});

setup('authenticate the second admin', async ({ page, browserName }) => {
  const email = process.env.PLAYWRIGHT_ADMIN2_USERNAME || '';
  const password = process.env.PLAYWRIGHT_ADMIN2_PASSWORD || '';
  setup.skip(!email || !password, 'no second admin in e2e/.env.development: pnpm e2e:accounts creates one');
  await signIn(page, email, password, `admin2-${browserName}.json`);
});
