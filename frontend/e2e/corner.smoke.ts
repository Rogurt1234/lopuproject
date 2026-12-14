import { expect, test, type Page, type Route } from '@playwright/test';
import { actAsScreen, pairedScreen } from './device-api';
import { watchProblems } from './support';

const canvas = (page: Page) => page.locator('h1.sr-only + div');
const corner = (page: Page) => page.getByRole('img', { name: 'QR-kood: muuda seda ekraani telefonis' });
/** The module paths of every corner code in the DOM (two only while a new one fades in). */
const codes = (page: Page) => corner(page).locator('path').evaluateAll((paths) => paths.map((path) => path.getAttribute('d') ?? ''));

test.describe('corner QR on the paired screen', () => {
  test.use({ viewport: { width: 720, height: 1280 } });

  test('about 2.5 cm on the 7-inch panel, bottom right, with its label and no other QR code', async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen);
    const problems = watchProblems(page);
    await page.goto('/ekraan');
    await expect(corner(page)).toBeVisible();
    const [box, frame] = await Promise.all([corner(page).boundingBox(), canvas(page).boundingBox()]);
    // 7" 720×1280 is 82.6 px/cm: six device pixels per module of a 37-module tile.
    expect(box?.width).toBe(222);
    expect(box && frame && frame.x + frame.width - (box.x + box.width)).toBeLessThan(48);
    expect(box && frame && frame.y + frame.height - (box.y + box.height)).toBeLessThan(80);
    await expect(page.getByText('Muuda ekraani', { exact: true })).toBeVisible();
    await expect(page.locator('svg[role="img"]')).toHaveCount(1);
    expect(problems).toEqual([]);
  });

  test('the next code is fetched early and swapped in; without one, the old code goes when it expires', async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen);
    const start = Date.now();
    const code = (token: string, from: number) => ({
      url: `${baseURL}/r/${token}`,
      validFrom: new Date(from).toISOString(),
      rotateAt: new Date(from + 60_000).toISOString(),
      expiresAt: new Date(from + 180_000).toISOString(),
    });
    let nextAvailable = true;
    const asked: string[] = [];
    await page.route(`**/api/v1/devices/${screen.deviceId}/remote-qr**`, (route: Route) => {
      const next = new URL(route.request().url()).searchParams.get('next') === '1';
      asked.push(next ? 'next' : 'current');
      if (!next) return route.fulfill({ json: code('AAAAAAAAAAAAAAAA', start) });
      if (!nextAvailable) return route.fulfill({ status: 503, json: { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'test' } } });
      return route.fulfill({ json: code('BBBBBBBBBBBBBBBB', start + 60_000) });
    });
    await page.clock.install({ time: start });
    await page.goto('/ekraan');
    await expect(corner(page)).toBeVisible();
    const [first] = await codes(page);

    // Rotation at +60 s; the swap waits for a scene boundary, at most 45 s.
    await page.clock.fastForward(61_000);
    await page.clock.fastForward(46_000);
    await page.clock.runFor(1000);
    await expect.poll(async () => {
      const shown = await codes(page);
      return shown.length === 1 && shown[0] !== first;
    }).toBe(true);
    expect(asked).toContain('next');

    // The new code's window: no next code this time, so at its expiry it gives way to "Ühendus puudub".
    nextAvailable = false;
    await page.clock.fastForward(200_000);
    await expect(page.getByText('Ühendus puudub')).toBeVisible();
    await expect(corner(page)).toHaveCount(0);
  });
});
