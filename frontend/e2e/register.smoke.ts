import { expect, test, type Page } from '@playwright/test';
import { CITIES, energySettings, NETWORKS, NEWS_TOPICS } from '../src/register/catalog';
import { newScreen } from './device-api';
import { PASSWORD, registerAccount, watchProblems } from './support';

const PREVIEW = 'Eelvaade: nii näeb ekraan välja praeguste valikutega';
const email = () => `register-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;

/** The section keys of the preview's scene area, top to bottom. */
const sectionOrder = (page: Page) => page.getByRole('region', { name: PREVIEW }).locator('[data-section]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-section')));

test.describe('interactive registration', () => {
  test('the copied cities, tariffs and topics are the ones the backend accepts', async ({ request, context, baseURL }) => {
    const origin = { Origin: baseURL ?? '' };
    const created = await request.post('/api/v1/onboarding/drafts', { headers: origin, data: {} });
    expect(created.status()).toBe(201);
    const { draftId, draftToken } = (await created.json()) as { draftId: string; draftToken: string };
    const headers = { ...origin, 'X-Hommik-Draft-Token': draftToken };
    const step = (name: string, data: unknown) => request.put(`/api/v1/onboarding/drafts/${draftId}/steps/${name}`, { headers, data: { action: 'completed', data } });
    for (const city of CITIES) expect((await step('location', { cityId: city.id })).status(), city.id).toBe(200);
    for (const network of NETWORKS) {
      for (const item of network.packages) {
        const response = await step('energy', energySettings({ operator: network.id, package: item.id }, null));
        expect(response.status(), `${network.id}/${item.id}: ${await response.text()}`).toBe(200);
      }
    }

    // With an account, the catalogues themselves: names, places and how each package prices the day.
    await registerAccount(context, baseURL ?? '');
    const cities = ((await (await context.request.get('/api/v1/cities')).json()) as { cities: { id: string; name: string; lat: number; lon: number }[] }).cities;
    expect(cities.map(({ id, name, lat, lon }) => ({ id, name, lat, lon })).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      CITIES.map(({ id, name, lat, lon }) => ({ id, name, lat, lon })).sort((a, b) => a.id.localeCompare(b.id)),
    );
    type Package = { package: string; packageName: string; dayRate: number; nightRate: number; peakRate: number | null };
    const energy = (await (await context.request.get('/api/v1/catalog/energy')).json()) as { operators: { id: string; name: string; packages: Package[] }[] };
    for (const network of NETWORKS) {
      const operator = energy.operators.find((item) => item.id === network.id);
      expect(operator?.name).toBe(network.name);
      for (const item of network.packages) {
        const tariff = operator?.packages.find((entry) => entry.package === item.id);
        expect(tariff?.packageName).toBe(item.name);
        const kind = tariff?.peakRate !== null ? 'peak' : tariff.dayRate === tariff.nightRate ? 'single' : 'daynight';
        expect(kind, item.id).toBe(item.kind);
      }
    }
    const news = (await (await context.request.get('/api/v1/catalog/news')).json()) as { categories: { id: string }[] };
    for (const topic of NEWS_TOPICS) expect(news.categories.map((category) => category.id)).toContain(topic);
  });

  test('from the website: one question at a time beside the live wall, the account last', async ({ page }) => {
    const problems = watchProblems(page, [/^\/api\/v1\/auth\/me$/, /^\/api\/v1\/me\/setup\/next$/]);
    await page.goto('/registreeru');
    await expect(page.getByRole('heading', { name: 'Kus sa elad?' })).toBeVisible();
    const wall = page.getByRole('region', { name: PREVIEW });
    await expect(wall).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Registreerimise edenemine' })).toHaveAttribute('aria-valuenow', '1');

    // 1. The city: the weather appears in the preview.
    await expect(wall.getByText('Tartu')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Tartu' }).click();
    await expect(wall.getByText('Tartu')).toBeVisible();
    await page.getByRole('button', { name: 'Edasi' }).click();

    // 2. The modules: each one slides into the preview; the order is changed with the arrows and by dragging.
    await expect(page.getByRole('heading', { name: 'Mida tahad hommikul esimesena näha?' })).toBeVisible();
    for (const name of ['Uudised', 'Bussid', 'Elekter', 'Kalender']) {
      const tile = page.getByRole('button', { name: new RegExp(`^${name}`) });
      await tile.click();
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(wall.getByText('Esikülg')).toBeVisible();
    await expect.poll(() => sectionOrder(page)).toEqual(['news', 'buses', 'calendar']);
    await page.getByRole('button', { name: 'Liiguta üles: Bussid' }).click();
    await expect.poll(() => sectionOrder(page)).toEqual(['buses', 'news', 'calendar']);
    const news = await wall.locator('[data-section="news"]').boundingBox();
    const buses = await wall.locator('[data-section="buses"]').boundingBox();
    if (!news || !buses) throw new Error('no sections');
    await page.mouse.move(news.x + news.width / 2, news.y + 4);
    await page.mouse.down();
    await page.mouse.move(buses.x + buses.width / 2, buses.y + 6, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => sectionOrder(page)).toEqual(['news', 'buses', 'calendar']);

    // Autosave and resume: a reload comes back to the same question with the same answers.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Mida tahad hommikul esimesena näha?' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Uudised/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Edasi' }).click();

    // 3. Buses: a stop from the map picker's search; the preview shows its departures board.
    await expect(page.getByRole('heading', { name: 'Millised peatused?' })).toBeVisible();
    await page.getByRole('button', { name: 'Vali peatused kaardilt' }).click();
    const dialog = page.getByRole('dialog', { name: 'Vali peatused' });
    const search = dialog.getByRole('combobox', { name: 'Otsi aadressi või peatust' });
    await search.fill('Estonia');
    await expect(dialog.getByRole('group', { name: 'Peatused' }).getByRole('option').first()).toBeVisible();
    await search.press('ArrowDown');
    await search.press('Enter');
    await dialog.getByRole('button', { name: 'Lisa lemmikuks' }).click();
    await dialog.getByRole('button', { name: 'Valmis' }).first().click();
    await expect(page.getByRole('button', { name: /^Eemalda peatus/ })).toHaveCount(1);
    await expect(wall.locator('[data-section="buses"]')).not.toContainText('Lemmikpeatusi pole');
    await page.getByRole('button', { name: 'Edasi' }).click();

    // The calendar is optional and its connection is tested separately.
    await expect(page.getByRole('heading', { name: 'Ühenda kalender' })).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '4');
    await expect(page.getByRole('heading', { name: 'Ühenda kalender' })).toBeFocused();
    await page.getByRole('button', { name: 'Jäta vahele' }).click();

    await expect(page.getByRole('heading', { name: 'Sinu elektri hind' })).toBeVisible();
    await page.getByRole('radio', { name: 'Imatra Elekter' }).click();
    await page.getByRole('radio', { name: /^Partner 12\/12 Öösel/ }).click();
    await page.getByRole('radio', { name: /^Korter/ }).click();
    await expect(page.getByText('Lõpphind praegu')).toBeVisible();
    await page.getByRole('button', { name: 'Edasi' }).click();

    // 6. News: topics and the Estonia/world balance.
    await expect(page.getByRole('heading', { name: 'Milliseid uudiseid?' })).toBeVisible();
    await page.getByRole('button', { name: 'Majandus' }).click();
    await page.getByRole('button', { name: 'Edasi' }).click();

    // 7. The look: the theme cross-fades, the clock changes style, the night view.
    await expect(page.getByRole('heading', { name: 'Kell ja välimus' })).toBeVisible();
    await page.getByRole('radio', { name: 'Tume' }).click();
    await expect(wall).toHaveClass(/\bdark\b/);
    await page.getByRole('radio', { name: 'Osutitega' }).click();
    await page.getByRole('button', { name: 'Vaata öist vaadet' }).click();
    await expect(page.getByRole('button', { name: 'Tagasi päevavaatesse' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Edasi' }).click();

    // With no mail configured, the new account can open the dashboard immediately.
    await expect(page.getByRole('heading', { name: 'Salvesta oma Hommik' })).toBeVisible();
    const address = email();
    await page.getByLabel('Nimi').fill('Kati');
    await page.getByLabel('E-post').fill(address);
    await page.getByLabel('Parool', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Loo konto' }).click();
    await expect(page.getByRole('heading', { name: 'Sinu Hommik on valmis' })).toBeVisible();
    await expect(page.getByText('E-post kinnitamata')).toBeVisible();

    // Every answer reached the account with the draft.
    const preferences = (await (await page.request.get('/api/v1/me/preferences')).json()) as {
      location: { cityId: string };
      features: { enabled: string[] };
      energy: { operator: string; package: string; monthlyConsumptionKwh: number | null };
      news: { categories: string[] };
      display: { theme: string };
    };
    expect(preferences.location.cityId).toBe('tartu');
    expect(preferences.features.enabled).toEqual(expect.arrayContaining(['weather', 'news', 'transport', 'electricity']));
    expect(preferences.energy).toMatchObject({ operator: 'imatra', package: 'partner-12-12', monthlyConsumptionKwh: 150 });
    expect(preferences.news.categories).toContain('economy');
    expect(preferences.display.theme).toBe('dark');
    const clock = (await (await page.request.get('/api/v1/me/clock-settings')).json()) as { style: string };
    expect(clock.style).toBe('analog');
    const stops = (await (await page.request.get('/api/v1/me/transport/favourites')).json()) as { favourites: unknown[] };
    expect(stops.favourites).toHaveLength(1);

    await expect(page.getByText('Ühenda ekraan: ühenda see vooluvõrku ja skanni ekraanil olev QR-kood.')).toBeVisible();
    await page.getByRole('link', { name: 'Ava Hommik' }).click();
    await expect(page).toHaveURL(/\/$/);
    // Finished: a later visit starts a new registration instead of resuming this one.
    expect(await page.evaluate(() => window.localStorage.getItem('hommik.registration'))).toBeNull();
    expect(problems).toEqual([]);
  });

  test.describe('from a screen', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test('the phone mirrors the wall and a new account returns to its paired screen without SMTP', async ({ page, request }) => {
      const screen = await newScreen(request);
      const problems = watchProblems(page, [/^\/api\/v1\/auth\/me$/, /^\/api\/v1\/me\/setup\/next$/]);
      await page.goto(new URL(screen.setupUrl).pathname);
      await page.getByRole('button', { name: 'Esik' }).click();
      await page.getByRole('button', { name: 'Alusta', exact: true }).click();

      await expect(page.getByRole('heading', { name: 'Kus sa elad?' })).toBeVisible();
      await expect(page.getByText('Vaata oma ekraani – see muutub kaasa')).toBeVisible();
      await page.getByRole('radio', { name: 'Pärnu' }).click();
      await expect(page.getByRole('region', { name: PREVIEW }).getByText('Pärnu')).toBeVisible();
      // The wall reads the same draft with its own credential and shows the same city.
      const draft = (await page.evaluate(() => JSON.parse(window.sessionStorage.getItem('hommik.setup') ?? 'null'))) as { draft: { draftId: string } };
      await expect
        .poll(async () => {
          const response = await request.get(`/api/v1/onboarding/drafts/${draft.draft.draftId}/preview?layout=portrait`, { headers: { Authorization: `Bearer ${screen.token}` } });
          return response.ok() ? ((await response.json()) as { city: { id: string } }).city.id : response.status();
        })
        .toBe('parnu');

      // The city is kept; the modules and the look stay as they are.
      await page.getByRole('button', { name: 'Edasi' }).click();
      await expect(page.getByRole('heading', { name: 'Mida tahad hommikul esimesena näha?' })).toBeVisible();
      await page.getByRole('button', { name: 'Jäta vahele' }).click();
      await expect(page.getByRole('heading', { name: 'Kell ja välimus' })).toBeVisible();
      await page.getByRole('button', { name: 'Jäta vahele' }).click();
      await expect(page.getByRole('heading', { name: 'Salvesta oma Hommik' })).toBeVisible();
      const address = email();
      await page.getByLabel('Nimi').fill('Mart');
      await page.getByLabel('E-post').fill(address);
      await page.getByLabel('Parool', { exact: true }).fill(PASSWORD);
      await page.getByRole('button', { name: 'Loo konto' }).click();

      // The completed draft pairs the screen and keeps its orientation setup available.
      await expect(page).toHaveURL(new RegExp(`${new URL(screen.setupUrl).pathname}$`));
      await expect(page.getByText('E-post kinnitamata')).toBeVisible();
      const preferences = (await (await page.request.get('/api/v1/me/preferences')).json()) as { location: { cityId: string } };
      expect(preferences.location.cityId).toBe('parnu');
      const devices = (await (await page.request.get('/api/v1/me/devices')).json()) as { devices: { paired: boolean }[] };
      expect(devices.devices.filter((device) => device.paired)).toHaveLength(1);
      await expect(page.getByText('Kas ekraanil olev pilt on õiget pidi?')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Vaata ekraanilt uut koodi' })).toHaveCount(0);
      expect(problems).toEqual([]);
    });

    test('an existing account signing in from the last question claims the screen itself', async ({ browser, page, request, baseURL }) => {
      const screen = await newScreen(request);
      const other = await browser.newContext();
      const address = await registerAccount(other, baseURL ?? '', 'Mari');
      await other.close();

      await page.goto(new URL(screen.setupUrl).pathname);
      await page.getByRole('button', { name: 'Alusta', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Kus sa elad?' })).toBeVisible();
      await page.getByRole('button', { name: 'Jäta vahele' }).click();
      await page.getByRole('button', { name: 'Jäta vahele' }).click();
      await page.getByRole('button', { name: 'Jäta vahele' }).click();
      await expect(page.getByRole('heading', { name: 'Salvesta oma Hommik' })).toBeVisible();
      await page.getByRole('main').getByRole('link', { name: 'Logi sisse' }).click();
      await page.getByLabel('E-post').fill(address);
      await page.getByLabel('Parool').fill(PASSWORD);
      await page.getByRole('button', { name: 'Logi sisse' }).click();
      // Not the new-account email check: the screen is claimed by this account.
      await expect(page.getByRole('heading', { name: 'Millest alustame?' })).toBeVisible();
    });
  });
});
