import { expect, test } from '@playwright/test';
import { newScreen, pairedScreen, remotePath } from './device-api';
import { registerAccount } from './support';

const pathOf = (url: string) => new URL(url).pathname;

/** The phone setup pages a person sees, on a common phone in light and dark. */
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`phone setup ${scheme}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme, isMobile: true, hasTouch: true });

    test('landing with a room chosen', async ({ page, request }) => {
      const screen = await newScreen(request);
      await page.goto(pathOf(screen.setupUrl));
      await page.getByRole('button', { name: 'Elutuba' }).click();
      await expect(page).toHaveScreenshot(`setup-landing-${scheme}.png`, { mask: [page.locator('header')] });
    });

    test('copy or start fresh', async ({ page, context, request, baseURL }) => {
      const screen = await newScreen(request);
      await registerAccount(context, baseURL ?? '', 'Mari');
      await page.goto(`${pathOf(screen.setupUrl)}?konto=1`);
      await expect(page.getByRole('heading', { name: 'Millest alustame?' })).toBeVisible();
      await expect(page).toHaveScreenshot(`setup-choose-${scheme}.png`, { mask: [page.locator('header')] });
    });
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`phone remote ${scheme}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme, isMobile: true, hasTouch: true });

    test('view session', async ({ browser, page, request, baseURL }) => {
      const owner = await browser.newContext();
      const screen = await pairedScreen(owner, baseURL ?? '');
      await owner.close();
      await page.goto(await remotePath(request, screen));
      await expect(page.getByRole('heading', { name: /^Muuda ekraani · / })).toBeVisible();
      await expect(page).toHaveScreenshot(`remote-view-${scheme}.png`, { fullPage: true, mask: [page.getByText(/^Link kehtib/), page.getByRole('heading', { level: 1 })] });
    });
  });
}

test.describe('device settings light', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('full settings', async ({ context, page, baseURL }) => {
    const screen = await pairedScreen(context, baseURL ?? '');
    await page.goto(`/seaded/seadmed/${screen.deviceId}`);
    await expect(page.getByRole('heading', { name: 'QR-kood ekraanil' })).toBeVisible();
    await expect(page).toHaveScreenshot('device-settings.png', { fullPage: true, mask: [page.locator('header').first(), page.getByRole('heading', { level: 2 }).first()] });
  });
});

test.describe('calendar settings light', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('add a calendar', async ({ context, page, baseURL }) => {
    await registerAccount(context, baseURL ?? '');
    await page.goto('/seaded/kalender');
    await page.getByRole('button', { name: 'Lisa kalender' }).click();
    await page.getByLabel('Kalendri link').fill('https://calendar.example/private/example.ics');
    await page.getByRole('button', { name: 'Testi' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Link töötab/ })).toBeVisible();
    await expect(page).toHaveScreenshot('calendar-add.png', { fullPage: true, mask: [page.locator('header').first(), page.getByRole('status').filter({ hasText: /Link töötab/ }).locator('ul')] });
  });
});
