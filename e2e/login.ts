import { test, type Locator, type Page } from '@playwright/test';

// The login page is found by structure, not by its copy: a password field, a
// button named like "password" that reveals it, an email field, a submit
// button. When the page changes, these four rules are what to update.
const PASSWORD_FIELD = 'input[type="password"]';
const PASSWORD_BUTTON = /password/i;
const EMAIL_FIELD = 'input[type="email"], input[name="email"], input[name="username"]';
const SUBMIT_BUTTON = /^(continue|sign in|log in)$/i;

/** With E2E_HELP set (`pnpm test:e2e:headed`), how long a person has to finish a sign-in the login page holds. */
export const HELP_MS = process.env.E2E_HELP ? 10 * 60_000 : 0;

const visible = (locator: Locator, timeout: number) =>
  locator.waitFor({ state: 'visible', timeout }).then(() => true, () => false);

/** The page's controls, for the error that says the login page changed. */
async function controls(page: Page) {
  const tree = await page.locator('body').ariaSnapshot().catch(() => '');
  return tree.split('\n').slice(0, 60).join('\n');
}

/** Fills and sends the login page the browser is on; returns its password box, hidden once sent. */
export async function submitLogin(page: Page, email: string, password: string): Promise<Locator> {
  const login = new URL(page.url()).origin;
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
  if (HELP_MS) await waitForPerson(page, login);
  return passwordBox;
}

/** A sign-in still on the login page after 15 s, which its reCAPTCHA can hold, waits for a person to finish it. */
async function waitForPerson(page: Page, login: string) {
  const left = (timeout: number) => page.waitForURL((url) => url.origin !== login, { timeout }).then(() => true, () => false);
  if (await left(15_000)) return;
  test.info().setTimeout(test.info().timeout + HELP_MS);
  console.log(`A sign-in needs a person: finish it in the open window within ${HELP_MS / 60_000} minutes.`);
  if (!(await left(HELP_MS))) throw new Error('No one finished the sign-in in the open window.');
}
