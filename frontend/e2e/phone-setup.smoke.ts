import { expect, test } from '@playwright/test';
import { ackRotation, newScreen, refreshCredential } from './device-api';
import { PASSWORD, registerAccount, watchProblems } from './support';

const pathOf = (url: string) => new URL(url).pathname;

test.describe('phone setup', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('existing account: name and room, sign in, start fresh, claim, rotation trial, done', async ({ browser, page, request, baseURL }) => {
    const screen = await newScreen(request);
    // The account exists already (made in another browser).
    const other = await browser.newContext();
    const email = await registerAccount(other, baseURL ?? '', 'Mari');
    await other.close();

    const problems = watchProblems(page, [/^\/api\/v1\/auth\/me$/]);
    await page.goto(pathOf(screen.setupUrl));
    await expect(page.getByRole('heading', { name: 'Seadistad uut ekraani' })).toBeVisible();
    await expect(page.getByText(/Raspberry Pi 5 · 7″ · 720×1280 · püstine/)).toBeVisible();
    await page.getByRole('button', { name: 'Köök' }).click();
    await expect(page.getByLabel('Ekraani nimi')).toHaveValue('Köök');

    await page.getByRole('button', { name: 'Mul on konto' }).click();
    await page.getByLabel('E-post').fill(email);
    await page.getByLabel('Parool').fill(PASSWORD);
    await page.getByRole('button', { name: 'Logi sisse' }).click();

    await expect(page.getByRole('heading', { name: 'Millest alustame?' })).toBeVisible();
    await expect(page.getByLabel('Alusta puhtalt')).toBeChecked();
    await page.getByRole('button', { name: 'Seo ekraan minu kontoga' }).click();

    await expect(page.getByRole('heading', { name: 'Kas ekraanil olev pilt on õiget pidi?' })).toBeVisible();
    const device = await (await page.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json();
    expect(device.device).toMatchObject({ name: 'Köök', room: 'Köök', paired: true });

    await page.getByRole('button', { name: 'Ei, pööra' }).click();
    await page.getByRole('button', { name: 'Paremale pööratud' }).click();
    await expect(page.getByRole('heading', { name: 'Pööran ekraani…' })).toBeVisible();
    const paired = await refreshCredential(request, screen);
    const trial = (await (await page.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).rotationTrial;
    expect(trial).toMatchObject({ orientation: 'landscape', rotationDegrees: 90, applied: false });
    await ackRotation(request, paired, trial.id);
    await expect(page.getByRole('heading', { name: 'Kas pilt on nüüd õiget pidi?' })).toBeVisible();
    await page.getByRole('button', { name: 'Jah, jäta nii' }).click();

    await expect(page.getByRole('heading', { name: 'Ekraan on valmis' })).toBeVisible();
    await expect(page.getByText('Kui tahad hiljem midagi muuta, skanni ekraani nurgas olevat QR-koodi.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ava ekraani seaded' })).toHaveAttribute('href', `/seaded/seadmed/${screen.deviceId}`);
    const after = await (await page.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json();
    expect(after.device.displaySettings).toMatchObject({ orientation: 'landscape', rotationDegrees: 90 });
    expect(problems).toEqual([]);
  });

  test('a second phone is told the screen is being set up elsewhere; a used or broken link asks for the new code', async ({ browser, page, request }) => {
    const screen = await newScreen(request);
    await page.goto(pathOf(screen.setupUrl));
    await expect(page.getByRole('heading', { name: 'Seadistad uut ekraani' })).toBeVisible();

    const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const phone = await second.newPage();
    await phone.goto(pathOf(screen.setupUrl));
    await expect(phone.getByRole('heading', { name: 'Seda ekraani seadistatakse juba teises seadmes' })).toBeVisible();
    await second.close();

    await page.goto('/seo/AAAAAAAAAAAAAAAAAAAAAA');
    await expect(page.getByRole('heading', { name: 'Vaata ekraanilt uut koodi' })).toBeVisible();
    await page.getByRole('link', { name: 'Sisesta ekraanil olev kood' }).click();
    await expect(page.getByRole('heading', { name: 'Sisesta ekraanil olev kood' })).toBeVisible();
  });

  test('the short code at /alusta opens the same setup; a new account goes on to registration with the screen draft', async ({ page, request }) => {
    const screen = await newScreen(request);
    await page.goto('/alusta');
    await page.getByLabel('Kood').fill('xx');
    await page.getByRole('button', { name: 'Jätka' }).click();
    await expect(page.getByRole('alert')).toHaveText('Kood on kuus tähte või numbrit.');
    await page.getByLabel('Kood').fill(screen.shortCode.toLowerCase());
    await page.getByRole('button', { name: 'Jätka' }).click();
    await expect(page.getByRole('heading', { name: 'Seadistad uut ekraani' })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/alusta\\?kood=${screen.shortCode}$`));

    await page.getByRole('button', { name: 'Alusta', exact: true }).click();
    await expect(page).toHaveURL(/\/registreeru$/);
    const context = await page.evaluate(() => JSON.parse(window.sessionStorage.getItem('hommik.setup') ?? 'null'));
    expect(context.draft.draftToken).toMatch(/^[0-9a-f]{64}$/);
  });
});
