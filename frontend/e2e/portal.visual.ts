import { expect, test } from '@playwright/test';
import { NETWORKS, PORTAL, servePortal } from './portal-mock';

/** The captive portal on a small and a common phone, light and dark. */
for (const scheme of ['light', 'dark'] as const) {
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    test.describe(`portal ${scheme} ${size.width}x${size.height}`, () => {
      test.use({ viewport: size, colorScheme: scheme, isMobile: true, hasTouch: true });

      test('network list', async ({ page }) => {
        await servePortal(page, { screen: '7A42' });
        await page.goto(PORTAL);
        await expect(page.locator('#networks button')).toHaveCount(4);
        await expect(page).toHaveScreenshot(`portal-list-${scheme}-${size.width}.png`);
      });

      test('password with an error', async ({ page }) => {
        const portal = await servePortal(page, { screen: '7A42' });
        await page.goto(PORTAL);
        await page.getByRole('button', { name: /^Kodu,/ }).click();
        await page.getByLabel('WiFi parool').fill('salajane-parool');
        await page.getByRole('button', { name: 'Ühenda' }).click();
        portal.networks({ networks: NETWORKS, scannedAt: null, refreshing: false, error: 'WRONG_PASSWORD' });
        await expect(page.getByRole('alert')).toBeVisible();
        await expect(page).toHaveScreenshot(`portal-error-${scheme}-${size.width}.png`);
      });
    });
  }
}
