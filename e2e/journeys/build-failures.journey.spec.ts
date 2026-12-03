import { test, expect, appHost as root, platformKey, navItem } from './helpers';
import {
  BUILD_MS,
  SEEDED_SITE,
  answerRequests,
  answerStops,
  composer,
  description,
  projectUrl,
  seedVersions,
  showsVersion,
  startProject,
  turnStarts,
  version,
} from './build-helpers';

/**
 * Build failures journey — how a request or a version goes wrong, and that Base says so with the
 * next step (spec 001: BUILD-07 to BUILD-11, BUILD-13, BUILD-18, BUILD-20). As the admin.
 *
 * The platform cannot be steered into running out of credits, failing a request, a build that
 * fails on demand or 15 minutes of agent time, so BUILD-07, -08, -09, -18 and -20 answer the request
 * on the chat socket, or serve the project's records, as the platform would; every other step
 * is live. Each test starts its own project, never sent to the agent unless it says so.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.describe('build failures journey', () => {
  // Starting a project may set Base up on the platform first (BUILD-05).
  test.setTimeout(5 * 60_000);

  test('BUILD-13 · an empty or too-long description starts nothing and is named beside the box', async ({ page }) => {
    await page.goto(appHost);
    const box = page.getByLabel('What do you want to build?');
    await expect(box).toBeVisible({ timeout: 30_000 });
    const start = page.getByRole('button', { name: 'Start building' });

    await start.click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Describe the app first.');
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(box).toHaveAccessibleDescription('Describe the app first.');

    await box.fill('x'.repeat(4001));
    await start.click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Keep it under 4,000 characters. This one has 4,001.');
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);

    await box.fill('a page');
    await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
  });

  // A project with a ready version 1, so a test can see that a failure keeps it.
  async function readyProject(page: import('@playwright/test').Page, what: string) {
    const id = await startProject(page, description(what));
    await seedVersions(page, id, [version(1, { status: 'ready' })], 1);
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    return id;
  }

  test('BUILD-07 · out of credits, the request is refused, the chat says how to add them, and ready versions stay', async ({ page }) => {
    const sent = await answerRequests(page, (ws) => ws.send(JSON.stringify({ error: 'Payment required', status_code: 402 })));
    await readyProject(page, 'a page that says hello');
    await composer(page).fill('Make the heading blue.');
    await composer(page).press('Enter');
    await expect(page.getByText('The platform refused the request: it’s out of credits.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Add credits' })).toHaveAttribute('href', `/platform/${platformKey}/admin/billing`);
    expect(sent.map((s) => s.prompt)).toEqual(['Make the heading blue.']);
    await showsVersion(page, 1);
    await expect(page.getByRole('button', { name: 'Versions (1)' })).toBeVisible();
  });

  test('BUILD-08 · a request that fails on the platform is named, and Try again sends it again', async ({ page }) => {
    const sent = await answerRequests(page, (ws) => ws.send(JSON.stringify({ error: 'Internal error', status_code: 500 })));
    await readyProject(page, 'a page that says hello');
    await composer(page).fill('Add a contact form.');
    await composer(page).press('Enter');
    await expect(page.getByRole('alert').filter({ hasText: 'The request failed on the platform.' })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => sent.map((s) => s.prompt)).toEqual(['Add a contact form.', 'Add a contact form.']);
    await showsVersion(page, 1);
  });

  test('BUILD-20 · a request whose chat errors after the agent finished still becomes a version, as the platform saved it', async ({ page }) => {
    await answerRequests(page, (ws) => ws.send(JSON.stringify({ error: 'Internal error', status_code: 500 })));
    await readyProject(page, 'a page that says hello');
    // The platform's session, as it is once the agent finished and handed the archive over.
    const share = { id: 'c1', name: 'share_files', args: { paths: ['/workspace/.base/out/v2.zip'] } };
    const shared = 'Shared /workspace/.base/out/v2.zip with the user as artifact 999999999 (v2.zip)';
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/users\/[^/]+\/sessions\/[^/?]+\/$/, (route) =>
      route.request().method() !== 'GET'
        ? route.continue()
        : route.fulfill({
            json: {
              count: 1,
              results: [
                {
                  type: 'ai',
                  content: 'Version 2 adds a contact form.',
                  timestamp: new Date().toISOString().replace('T', ' ').replace('Z', '000+00:00'),
                  additional_kwargs: {
                    __intermediate_messages__: [
                      { type: 'ai', data: { type: 'ai', tool_calls: [share] } },
                      { type: 'tool', data: { type: 'tool', name: 'share_files', tool_call_id: 'c1', content: shared } },
                    ],
                  },
                },
              ],
            },
          }),
    );
    await composer(page).fill('Add a contact form.');
    await composer(page).press('Enter');
    await expect(page.getByRole('button', { name: 'Versions (2)' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('The request failed on the platform.')).toHaveCount(0);
  });

  test('BUILD-09 · a version that does not build is marked failed with the build’s last lines, and Fix it asks the agent', async ({ page }) => {
    const sent = await answerRequests(page, (ws) => ws.send(JSON.stringify({ error: 'Payment required', status_code: 402 })));
    const id = await startProject(page, description('a page that says hello'));
    const lines = "Type error: Property 'title' does not exist on type 'Props'.\nError: Command \"next build\" exited with 1";
    await seedVersions(
      page,
      id,
      [version(1, { status: 'ready' }), version(2, { status: 'failed', error: 'build', detail: 'Command "pnpm run build" exited with 1', logTail: lines })],
      1,
    );
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    const failure = page.getByRole('alert').filter({ hasText: 'Version 2 didn’t build: the build failed.' });
    await expect(failure).toContainText('Command "pnpm run build" exited with 1');
    await failure.getByText('The build’s last lines').click();
    await expect(failure.locator('pre')).toHaveText(lines);
    await expect(page.getByRole('region', { name: 'Preview' }).locator('iframe')).toHaveAttribute('src', `${SEEDED_SITE}/`);
    await failure.getByRole('button', { name: 'Fix it' }).click();
    await expect.poll(() => sent.at(-1)?.prompt ?? '').toContain('Version 2 did not build on hosting: the build failed: Command "pnpm run build" exited with 1');
    expect(sent.at(-1)?.prompt).toContain("Property 'title' does not exist");
  });

  test('BUILD-10 · stopping the agent shows it stopping, ends the request without a version, and keeps the preview', async ({ page }) => {
    test.setTimeout(BUILD_MS);
    // Live: a real request, stopped as soon as the agent streams.
    await readyProject(page, 'a page that says hello');
    await composer(page).fill('Add a page about the team, with three people.');
    await composer(page).press('Enter');
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(stop).toBeEnabled({ timeout: 120_000 });
    await stop.click();
    await expect(page.getByText('Stopping after the agent’s current step…')).toBeVisible();
    await expect(page.getByText('Stopped. The request ended without a new version.')).toBeVisible({ timeout: 5 * 60_000 });
    await showsVersion(page, 1);
    await expect(page.getByRole('button', { name: 'Versions (1)' })).toBeVisible();
  });

  test('BUILD-11 · with a typed request unsent, leaving the project or closing the page asks first', async ({ page }) => {
    const id = await startProject(page, description('a page that says hello'));
    // A new project's description waits in the composer: an unsent request.
    await expect(composer(page)).not.toHaveValue('', { timeout: 60_000 });
    const asked: string[] = [];
    page.once('dialog', (dialog) => {
      asked.push(dialog.message());
      void dialog.dismiss();
    });
    await navItem(page, 'Projects').click();
    await expect.poll(() => asked).toEqual(['The agent is still working, or your message isn’t sent. Leave this project?']);
    await expect(page).toHaveURL(new RegExp(`/projects/${id}`));

    const unload = new Promise<string>((resolve) => page.once('dialog', (dialog) => (resolve(dialog.type()), void dialog.dismiss())));
    await page.close({ runBeforeUnload: true });
    expect(await unload).toBe('beforeunload');
  });

  test('BUILD-18 · at 15 minutes of agent time Base stops the request, keeps what was ready, and offers Continue', async ({ page }) => {
    await page.clock.install();
    await answerStops(page);
    const sent = await answerRequests(page, (ws, frame) => {
      // The first request runs until Base stops it; Continue is answered and ended at once.
      if (frame.prompt === 'Add a blog with three posts.') turnStarts(ws);
      else ws.send(JSON.stringify({ error: 'Payment required', status_code: 402 }));
    });
    await readyProject(page, 'a page that says hello');
    await composer(page).fill('Add a blog with three posts.');
    await composer(page).press('Enter');
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled({ timeout: 30_000 });
    await page.clock.fastForward('15:01');
    await expect(page.getByText('Stopped after 15 minutes. Nothing finished is lost.')).toBeVisible({ timeout: 30_000 });
    await showsVersion(page, 1);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect
      .poll(() => sent.at(-1)?.prompt)
      .toBe('Base stopped your last request at its time limit. Carry on from where you were: finish the change, then hand the app over.');
  });
});
