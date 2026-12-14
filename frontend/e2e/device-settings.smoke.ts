import { expect, test } from '@playwright/test';
import { ackActions, ackRotation, pairedScreen, remotePath } from './device-api';
import { watchProblems } from './support';

test.describe('full device settings', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the owner changes the screen, who may scan it and its notifications; restores a QR change; identifies it', async ({ browser, context, page, request, baseURL }) => {
    const screen = await pairedScreen(context, baseURL ?? '');
    const detail = async () => (await (await context.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json());
    const problems = watchProblems(page);

    // A guest changes the speed through the QR code first.
    const guest = await browser.newContext();
    const remote = await guest.newPage();
    await remote.goto(await remotePath(request, screen));
    const before = (await detail()).profile.speed;
    await remote.getByRole('radio', { name: before === 'fast' ? 'Rahulik' : 'Kiire' }).click();
    await expect(remote.getByRole('status').filter({ hasText: 'Muudetud' })).toBeVisible();
    await guest.close();

    await page.goto('/seaded/seadmed');
    const name = (await detail()).device.name as string;
    await page.getByRole('main').getByRole('link', { name: new RegExp(name) }).click();
    await expect(page.getByRole('heading', { name: 'Ekraani seaded' })).toBeVisible();

    await page.getByRole('radio', { name: 'Tume', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
    await expect.poll(async () => (await detail()).profile.theme).toBe('dark');

    await page.getByRole('radio', { name: 'Ainult leibkonnaliikmed' }).click();
    await expect.poll(async () => (await detail()).remote.mode).toBe('household_only');
    await page.getByRole('radio', { name: 'Iga muudatus' }).click();
    await expect.poll(async () => (await detail()).remote.notifications).toBe('every_change');

    const history = page.getByRole('heading', { name: 'Muudatuste ajalugu (30 päeva)' }).locator('xpath=..');
    const qrChange = history.getByRole('listitem').filter({ hasText: 'QR-koodiga' }).filter({ hasText: 'Kiirus' }).first();
    await expect(qrChange).toBeVisible();
    await qrChange.getByRole('button', { name: 'Taasta' }).click();
    await expect(page.getByText('Taastatud. Ekraanil järgmisel vahetusel.')).toBeVisible();

    await page.getByRole('button', { name: 'Tuvasta' }).click();
    await expect(page.getByText('Saadetud…')).toBeVisible();
    await expect.poll(() => ackActions(request, screen)).toContain('identify');
    await expect(page.getByText('Ekraan vilgutas.')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('a silent screen says so; factory reset needs two confirmations; rotation is a trial', async ({ context, page, request, baseURL }) => {
    const screen = await pairedScreen(context, baseURL ?? '');
    await page.goto(`/seaded/seadmed/${screen.deviceId}`);
    await expect(page.getByRole('heading', { name: 'Ekraani seaded' })).toBeVisible();

    await page.route(`**/api/v1/me/devices/${screen.deviceId}/commands/*`, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const response = await route.fetch();
      const body = await response.json();
      return route.fulfill({ response, json: { action: { ...body.action, status: 'timed_out', message: 'Ekraan ei vasta' } } });
    });
    await page.getByRole('button', { name: 'Taaskäivita' }).click();
    await expect(page.getByText('Ekraan ei vasta')).toBeVisible();
    await page.unroute(`**/api/v1/me/devices/${screen.deviceId}/commands/*`);

    await page.getByRole('button', { name: 'Pööra ekraani' }).click();
    await page.getByRole('button', { name: 'Tagurpidi' }).click();
    await expect.poll(async () => (await (await context.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).rotationTrial?.id ?? null).not.toBeNull();
    const trialId = (await (await context.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).rotationTrial.id;
    await ackRotation(request, screen, trialId);
    await page.getByRole('button', { name: 'Jah, jäta nii' }).click();
    await expect.poll(async () => (await (await context.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).device.displaySettings.rotationDegrees).toBe(180);

    await page.getByRole('button', { name: 'Lähtesta tehaseseadetele' }).click();
    await page.getByRole('button', { name: 'Jätka' }).click();
    await expect(page.getByText('Kinnita veel kord: ekraan lähtestatakse jäädavalt.')).toBeVisible();
    await page.getByRole('button', { name: 'Lähtesta jäädavalt' }).click();
    await expect.poll(() => ackActions(request, screen)).toContain('factory-reset');
    await expect(page).toHaveURL(/\/seaded\/seadmed$/);
  });
});
