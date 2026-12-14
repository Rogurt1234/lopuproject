import { expect, test, type Page } from '@playwright/test';
import { NETWORKS, PORTAL, servePortal } from './portal-mock';

function watchConsole(browserPage: Page) {
  const problems: string[] = [];
  browserPage.on('console', (message) => {
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) problems.push(message.text());
  });
  browserPage.on('pageerror', (error) => problems.push(error.message));
  return problems;
}

test.describe('captive portal', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test('lists networks strongest first, one row per name, with locks and unsupported ones disabled', async ({ page: browserPage }) => {
    const problems = watchConsole(browserPage);
    const portal = await servePortal(browserPage, { screen: '7A42' });
    await browserPage.goto(PORTAL);
    await expect(browserPage.getByText('Hommik · ekraan 7A42')).toBeVisible();
    await expect(browserPage.getByRole('heading', { name: 'Vali oma WiFi-võrk' })).toBeVisible();
    const rows = browserPage.locator('#networks button');
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0)).toHaveAccessibleName('Kodu, signaal 4/4, parooliga');
    await expect(rows.nth(1)).toHaveAccessibleName('Kontor, signaal 4/4, ei toetata');
    await expect(rows.nth(1)).toBeDisabled();
    await expect(rows.nth(2)).toHaveAccessibleName('Kohvik, signaal 3/4, avatud');
    await expect(rows.nth(3)).toHaveAccessibleName('Naabri võrk, signaal 2/4, parooliga');
    for (const box of await Promise.all((await rows.all()).map((row) => row.boundingBox()))) expect(box && box.height >= 48).toBe(true);
    expect(portal.foreign).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('password with show/hide, connect, progress, then "Valmis" when the hotspot goes away', async ({ page: browserPage }) => {
    const problems = watchConsole(browserPage);
    const portal = await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await expect(browserPage.getByText('Hommik · ekraan', { exact: true })).toBeVisible();
    await browserPage.getByRole('button', { name: /^Kodu,/ }).click();
    await expect(browserPage.getByRole('heading', { name: 'Kodu' })).toBeVisible();
    const password = browserPage.getByLabel('WiFi parool');
    await password.fill('salajane-parool');
    await expect(password).toHaveAttribute('type', 'password');
    await browserPage.getByRole('button', { name: 'Näita' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    await expect(browserPage.getByRole('heading', { name: 'Ühendan võrguga Kodu…' })).toBeVisible();
    expect(portal.bodies).toEqual([{ ssid: 'Kodu', password: 'salajane-parool', hidden: false }]);
    await expect(password).toHaveValue('');
    portal.networks('gone');
    await expect(browserPage.getByRole('heading', { name: 'Valmis!' })).toBeVisible({ timeout: 15_000 });
    await expect(browserPage.getByText('Vaata ekraani ja skanni teine QR-kood.')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('a failed attempt brings the portal back with the reason and what to do', async ({ page: browserPage }) => {
    const portal = await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await browserPage.getByRole('button', { name: /^Kodu,/ }).click();
    await browserPage.getByLabel('WiFi parool').fill('vale-parool');
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    await expect(browserPage.getByRole('heading', { name: 'Ühendan võrguga Kodu…' })).toBeVisible();
    portal.networks({ networks: NETWORKS, scannedAt: null, refreshing: false, error: 'WRONG_PASSWORD' });
    await expect(browserPage.getByRole('alert')).toHaveText('Vale parool. Kontrolli parooli ja proovi uuesti.');
    await expect(browserPage.getByRole('heading', { name: 'Kodu' })).toBeVisible();
  });

  test('no internet (a hotel login network) and rate limits are explained', async ({ page: browserPage }) => {
    const portal = await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await browserPage.getByRole('button', { name: /^Kohvik,/ }).click();
    await expect(browserPage.getByLabel('WiFi parool')).toBeHidden();
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    portal.networks({ networks: NETWORKS, scannedAt: null, refreshing: false, error: 'NO_INTERNET' });
    await expect(browserPage.getByRole('alert')).toContainText('nõuab sisselogimist');
    portal.connect((route) => route.fulfill({ status: 429, json: { error: { code: 'RATE_LIMITED', message: 'Too many connection attempts.' } } }));
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    await expect(browserPage.getByRole('alert')).toHaveText('Liiga palju katseid. Oota minut ja proovi uuesti.');
  });

  test('a phone that rejoins after a failed attempt sees why it failed', async ({ page: browserPage }) => {
    const portal = await servePortal(browserPage);
    portal.networks({ networks: NETWORKS, scannedAt: null, refreshing: false, error: 'UNSUPPORTED_SECURITY' });
    await browserPage.goto(PORTAL);
    await expect(browserPage.getByRole('alert')).toHaveText(
      'Eelmine katse ei õnnestunud: Selle võrgu turvarežiimi ei toetata (nt ettevõtte võrk). Vali kodune WPA2 või WPA3 võrk.',
    );
  });

  test('checks the password length before asking the screen', async ({ page: browserPage }) => {
    const portal = await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await browserPage.getByRole('button', { name: /^Kodu,/ }).click();
    await browserPage.getByLabel('WiFi parool').fill('lühike');
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    await expect(browserPage.getByRole('alert')).toHaveText('Parool peab olema 8–63 märki.');
    expect(portal.bodies).toEqual([]);
  });

  test('a hidden network by name', async ({ page: browserPage }) => {
    const portal = await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await browserPage.getByRole('button', { name: 'Peidetud võrk' }).click();
    await browserPage.getByLabel('Võrgu nimi').fill('Salavõrk');
    await browserPage.getByLabel('WiFi parool').fill('peidetud-parool');
    await browserPage.getByRole('button', { name: 'Ühenda' }).click();
    await expect(browserPage.getByRole('heading', { name: 'Ühendan võrguga Salavõrk…' })).toBeVisible();
    expect(portal.bodies).toEqual([{ ssid: 'Salavõrk', password: 'peidetud-parool', hidden: true }]);
  });

  test('English, and a small phone without sideways scrolling', async ({ page: browserPage }) => {
    await browserPage.setViewportSize({ width: 320, height: 568 });
    await servePortal(browserPage);
    await browserPage.goto(PORTAL);
    await browserPage.getByRole('button', { name: 'English' }).click();
    await expect(browserPage.getByRole('heading', { name: 'Choose your Wi-Fi network' })).toBeVisible();
    await expect(browserPage.getByRole('button', { name: 'Kodu, signal 4 of 4, secured' })).toBeVisible();
    expect(await browserPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await browserPage.getByRole('button', { name: 'Eesti' }).click();
    await expect(browserPage.getByRole('heading', { name: 'Vali oma WiFi-võrk' })).toBeVisible();
  });
});
