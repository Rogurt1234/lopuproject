import { expect, test } from '@playwright/test';
import { pairedScreen, remotePath } from './device-api';
import { watchProblems } from './support';

test.describe('phone remote', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('a scan opens a view session: change, undo, reorder; private settings stay behind sign-in', async ({ browser, page, request, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    const profile = async () => (await (await owner.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).profile;
    const before = await profile();
    const problems = watchProblems(page);

    await page.goto(await remotePath(request, screen));
    await expect(page.getByRole('heading', { name: /^Muuda ekraani · / })).toBeVisible();
    await expect(page.getByText(/^Link kehtib veel (29|30) min$/)).toBeVisible();

    const fast = page.getByRole('radio', { name: 'Kiire' });
    await fast.click();
    await expect(page.getByRole('status').filter({ hasText: 'Muudetud' })).toContainText('Ekraanil järgmisel vahetusel');
    await expect.poll(async () => (await profile()).speed).toBe('fast');
    await page.getByRole('button', { name: 'Tühista' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Tühistatud' })).toBeVisible();
    await expect.poll(async () => (await profile()).speed).toBe(before.speed);

    const second = before.scenes[1].type as string;
    await page.getByRole('button', { name: /^Liiguta üles: / }).nth(1).click();
    await expect.poll(async () => (await profile()).scenes[0].type).toBe(second);
    expect((await profile()).sceneOrder).toBe('fixed');

    await expect(page.getByText('Kalender, elekter, WiFi, pööramine ja konto – logi sisse.')).toBeVisible();
    await expect(page.getByText('Allikate valimiseks logi sisse.')).toBeVisible();
    expect(problems).toEqual([]);
    await owner.close();
  });

  test('the owner gets the full session with named sources; household-only and expired codes are explained', async ({ browser, page, request, baseURL }) => {
    const owner = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const screen = await pairedScreen(owner, baseURL ?? '');
    const path = await remotePath(request, screen);

    const ownerPage = await owner.newPage();
    await ownerPage.goto(path);
    await expect(ownerPage.getByRole('link', { name: 'Ava ekraani kõik seaded' })).toHaveAttribute('href', `/seaded/seadmed/${screen.deviceId}`);
    await expect(ownerPage.getByText(/^Link kehtib veel/)).toHaveCount(0);
    await expect(ownerPage.getByRole('group', { name: 'Allikad' }).getByRole('button').first()).toBeVisible();

    const restricted = await owner.request.patch(`/api/v1/me/devices/${screen.deviceId}`, { headers: { Origin: baseURL ?? '' }, data: { accessMode: 'household_only' } });
    expect(restricted.ok()).toBe(true);
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Muutmine on piiratud' })).toBeVisible();
    await expect(page.getByText('Selle ekraani omanik lubab muudatusi ainult leibkonnaliikmetele – logi sisse.')).toBeVisible();

    await page.goto('/r/AAAAAAAAAAAAAAAA');
    await expect(page.getByRole('heading', { name: 'See kood aegus – skanni ekraanilt uus' })).toBeVisible();
    await owner.close();
  });
});
