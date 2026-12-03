import type { Locator, Page } from '@playwright/test';

// The login page is found by structure, not by its copy: a password field, a
// button named like "password" that reveals it, an email field, a submit
// button. When the page changes, these four rules are what to update.
const PASSWORD_FIELD = 'input[type="password"]';
const PASSWORD_BUTTON = /password/i;
const EMAIL_FIELD = 'input[type="email"], input[name="email"], input[name="username"]';
const SUBMIT_BUTTON = /^(continue|sign in|log in)$/i;

const visible = (locator: Locator, timeout: number) =>
  locator.waitFor({ state: 'visible', timeout }).then(() => true, () => false);

/** The page's controls, for the error that says the login page changed. */
async function controls(page: Page) {
  const tree = await page.locator('body').ariaSnapshot().catch(() => '');
  return tree.split('\n').slice(0, 60).join('\n');
}

/** Fills and sends the login page the browser is on; returns its password box, hidden once sent. */
export async function submitLogin(page: Page, email: string, password: string): Promise<Locator> {
  const passwordBox = page.locator(PASSWORD_FIELD).first();
  if (!(await visible(passwordBox, 5_000))) {
    const reveal = page.getByRole('button', { name: PASSWORD_BUTTON }).first();
    if (await visible(reveal, 30_000)) await reveal.click();
  }
  if (!(await visible(passwordBox, 15_000))) {
    throw new Error(
      `The login page offers no password sign-in I recognise. Its controls:\n${await controls(page)}\n` +
        '— update the four resolver rules at the top of e2e/login.ts, or ask your ibl.ai ' +
        'operator if the page now needs a code or CAPTCHA.',
    );
  }
  const emailBox = page
    .locator(EMAIL_FIELD)
    .or(page.getByRole('textbox', { name: /email|username/i }))
    .first();
  await emailBox.fill(email);
  await passwordBox.fill(password);
  await passwordBox.press('Enter');
  // A form that ignores Enter still has a submit button.
  const submitted = await passwordBox.waitFor({ state: 'hidden', timeout: 3_000 }).then(() => true, () => false);
  if (!submitted) {
    await page.getByRole('button', { name: SUBMIT_BUTTON }).first().click({ timeout: 5_000 }).catch(() => {});
  }
  return passwordBox;
}
