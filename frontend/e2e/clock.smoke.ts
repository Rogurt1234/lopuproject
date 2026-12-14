import { expect, test, type Page } from '@playwright/test';
import { actAsScreen, pairedScreen } from './device-api';

const tallinn = (at: number) => new Intl.DateTimeFormat('et-EE', { timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at));
/** The wall clock exposes the complete time as one string. */
const clockText = (page: Page) => page.locator('time .sr-only').first();

test.describe('wall clock', () => {
  test.use({ viewport: { width: 720, height: 1280 } });

  test('stays hidden until the Pi has synced its time', async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen, { timeSynced: false });
    await page.goto('/ekraan');
    await expect(page.getByText('Kell sünkroniseerub…')).toBeVisible();
    await expect(clockText(page)).toHaveCount(0);
  });

  test("shows the server's time even when the device clock is two hours wrong", async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen);
    await page.clock.install({ time: Date.now() + 2 * 3_600_000 });
    await page.goto('/ekraan');
    await expect(clockText(page)).toBeVisible();
    // The page's own clock is two hours ahead; the feed and /time replies pull it back to the server.
    await expect.poll(async () => (await clockText(page).textContent()) ?? '').toMatch(new RegExp(`^(${tallinn(Date.now())}|${tallinn(Date.now() + 60_000)})$`));
  });

  test('changes at the minute and jumps from 02:59 to 04:00 across spring DST', async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen, { serverClock: false });
    // 2027-03-28 00:59:57 UTC is 02:59:57 in Tallinn; at 01:00 UTC summer time starts (04:00).
    await page.clock.install({ time: new Date('2027-03-28T00:59:57.000Z') });
    await page.goto('/ekraan');
    await expect(clockText(page)).toHaveText('02:59');
    await page.clock.runFor(2000);
    await expect(clockText(page)).toHaveText('02:59');
    await page.clock.runFor(2000);
    await expect(clockText(page)).toHaveText('04:00');
  });
});
