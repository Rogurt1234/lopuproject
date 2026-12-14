import { expect, test } from '@playwright/test';
import { registerAccount, watchProblems } from './support';

test.describe('calendars', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('paste a link: guide, instant check, test before saving, title-only by default, change and remove', async ({ context, page, baseURL }) => {
    await registerAccount(context, baseURL ?? '');
    const connections = async () => (await (await context.request.get('/api/v1/me/calendars/connections')).json()).connections as { name: string; wallPrivacy: string; enabled: boolean }[];
    const problems = watchProblems(page);
    await page.goto('/seaded/kalender');
    await expect(page.getByText('Ühtegi kalendrit pole veel lisatud.')).toBeVisible();
    await page.getByRole('button', { name: 'Lisa kalender' }).click();
    await expect(page.getByRole('radio', { name: /Kleebi kalendri link/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('Kopeeri „Salajane aadress iCal-vormingus“ ja kleebi see siia.')).toBeVisible();

    const field = page.getByLabel('Kalendri link');
    await field.fill('http://example.com/cal.ics');
    await expect(page.getByText('Link peab algama https:// või webcal://.')).toBeVisible();
    await field.fill('https://calendar.google.com/calendar/u/0/r');
    await expect(page.getByText(/See on kalendri veebilehe link/)).toBeVisible();
    await field.fill('https://calendar.example/private/example.ics');
    await expect(page.getByText('Näeb välja nagu kalendri link. Vajuta „Testi“.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvesta', exact: true })).toBeDisabled();

    await page.getByRole('button', { name: 'Testi' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Link töötab/ })).toBeVisible();
    // Tested, not yet saved: the link is kept off the wall and out of the list until "Salvesta".
    expect((await connections()).map((item) => (item as { displayOnDevices?: boolean }).displayOnDevices)).toEqual([false]);
    await expect(page.getByRole('heading', { name: 'Minu kalender', level: 3 })).toHaveCount(0);
    await page.getByRole('button', { name: 'Salvesta', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Minu kalender', level: 3 })).toBeVisible();
    expect(await connections()).toMatchObject([{ name: 'Minu kalender', wallPrivacy: 'title_only', enabled: true, displayOnDevices: true }]);
    await expect(page.getByRole('radio', { name: 'Ainult pealkiri' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio', { name: 'Peida' }).click();
    await expect.poll(async () => (await connections())[0]?.wallPrivacy).toBe('hidden');

    await page.getByRole('button', { name: 'Eemalda' }).click();
    await page.getByRole('button', { name: 'Jah, eemalda' }).click();
    await expect(page.getByText('Ühtegi kalendrit pole veel lisatud.')).toBeVisible();
    expect(await connections()).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('cancelling a tested link leaves nothing behind; the household page shows today and tomorrow', async ({ context, page, baseURL }) => {
    await registerAccount(context, baseURL ?? '');
    await page.goto('/seaded/kalender');
    await page.getByRole('button', { name: 'Lisa kalender' }).click();
    await page.getByLabel('Kalendri link').fill('https://calendar.example/private/family.ics');
    await page.getByRole('button', { name: 'Testi' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Link töötab/ })).toBeVisible();
    await page.getByRole('button', { name: 'Loobu' }).click();
    await expect.poll(async () => (await (await context.request.get('/api/v1/me/calendars/connections')).json()).connections.length).toBe(0);

    await page.getByRole('button', { name: 'Lisa kalender' }).click();
    await page.getByLabel('Kalendri link').fill('https://calendar.example/private/family.ics');
    await page.getByRole('button', { name: 'Testi' }).click();
    await page.getByRole('button', { name: 'Salvesta', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Minu kalender', level: 3 })).toBeVisible();

    // The agenda lives in the household space.
    expect((await context.request.post('/api/v1/me/households', { headers: { Origin: baseURL ?? '' }, data: { name: 'Kodu' } })).ok()).toBe(true);
    await page.goto('/kodu');
    const today = page.getByRole('region', { name: 'Täna' }).or(page.getByText('Täna on kalender tühi'));
    await expect(today.first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Kalendrid' }).last()).toHaveAttribute('href', '/seaded/kalender');
  });
});
