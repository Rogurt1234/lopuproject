import { expect, test, type Page } from '@playwright/test';
import { pairedScreen, remotePath } from './device-api';
import { registerAccount, watchProblems } from './support';

const favourites = async (page: Page) => (await (await page.request.get('/api/v1/me/transport/favourites')).json()).favourites as { stopId: string; lineId?: string; direction?: number }[];

test.describe('stop picker', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('search, the stop card, star it, choose one line and direction, nearest stops, order', async ({ context, page, baseURL }) => {
    await registerAccount(context, baseURL ?? '');
    const problems = watchProblems(page);
    await page.goto('/liikumine');
    await page.getByRole('button', { name: 'Vali peatused kaardilt' }).click();
    const dialog = page.getByRole('dialog', { name: 'Vali peatused' });
    await expect(dialog.getByRole('region', { name: 'Peatuste kaart' })).toBeVisible();

    const search = dialog.getByRole('combobox', { name: 'Otsi aadressi või peatust' });
    await search.fill('Estonia');
    const stopOption = dialog.getByRole('group', { name: 'Peatused' }).getByRole('option').first();
    await expect(stopOption).toBeVisible();
    await search.press('ArrowDown');
    await search.press('Enter');

    await expect(dialog.getByRole('button', { name: 'Lisa lemmikuks' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Lisa lemmikuks' }).click();
    await expect.poll(async () => (await favourites(page)).length).toBe(1);
    await expect(dialog.getByRole('button', { name: /^Lohista, et muuta järjekorda:/ })).toHaveText('★1');

    // One line in one direction instead of every line at the stop.
    const direction = dialog.getByRole('radiogroup', { name: 'Liinid ja suunad' }).getByRole('radio').nth(1);
    if (await direction.count()) {
      await direction.click();
      await dialog.getByRole('button', { name: 'Muuda valikut' }).click();
      await expect.poll(async () => (await favourites(page))[0]?.lineId ?? null).not.toBeNull();
    }

    // The accessible list: the stops nearest to the map's centre, each with its own actions.
    const nearbyResponse = page.waitForResponse((response) => response.url().includes('/transport/stops/nearby') && response.ok());
    await dialog.getByRole('button', { name: 'Lähimad peatused' }).click();
    const nearby = dialog.getByRole('region', { name: 'Lähimad peatused' });
    const nearbyData = (await (await nearbyResponse).json()) as { available: boolean; stops: unknown[] };
    if (!nearbyData.available) {
      await expect(nearby.getByText('Läheduses olevate peatuste andmed pole praegu saadaval.')).toBeVisible();
    } else if (nearbyData.stops.length === 0) {
      await expect(nearby.getByText('Läheduses peatusi ei leitud.')).toBeVisible();
    } else {
      await expect(nearby.getByRole('listitem').first()).toBeVisible();
    }

    // A second stop by search (any stop the catalogue knows besides the first), then the order.
    const first = (await favourites(page))[0]?.stopId;
    const other = await (async () => {
      for (const q of ['Balti jaam', 'Kaubamaja', 'Hobujaama', 'Vabaduse', 'Tartu']) {
        const hits = (await (await page.request.get(`/api/v1/geo/search?q=${encodeURIComponent(q)}`)).json()).stops as { id: string; name: string }[];
        const hit = hits.find((stop) => stop.id !== first);
        if (hit) return { q, hit };
      }
      return null;
    })();
    if (other) {
      const search2 = dialog.getByRole('combobox', { name: 'Otsi aadressi või peatust' });
      await search2.fill(other.q);
      await dialog.getByRole('group', { name: 'Peatused' }).getByRole('option', { name: new RegExp(other.hit.name) }).first().click();
      await dialog.getByRole('button', { name: 'Lisa lemmikuks' }).click();
      await expect.poll(async () => (await favourites(page)).length).toBe(2);
      await dialog.getByRole('button', { name: /^Liiguta üles: / }).nth(1).click();
      await expect.poll(async () => (await favourites(page))[0]?.stopId).toBe(other.hit.id);
    }

    await dialog.getByRole('button', { name: 'Valmis' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Peatused' }).getByRole('region', { name: 'Estonia', exact: true })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('a scan without an account picks stops by search only', async ({ browser, page, request, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await page.goto(await remotePath(request, screen));
    await page.getByRole('button', { name: 'Vali peatused kaardilt' }).click();
    const dialog = page.getByRole('dialog', { name: 'Vali peatused' });
    await expect(dialog.getByText('Kaardil on ainult valitud ja leitud peatused. Otsi peatust nime järgi.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Lähimad peatused' })).toHaveCount(0);
    await dialog.getByRole('combobox', { name: 'Otsi aadressi või peatust' }).fill('Estonia');
    await dialog.getByRole('group', { name: 'Peatused' }).getByRole('option').first().click();
    await dialog.getByRole('button', { name: 'Lisa lemmikuks' }).click();
    await dialog.getByRole('button', { name: 'Valmis' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Muudetud' })).toBeVisible();
    await expect
      .poll(async () => (await (await owner.request.get(`/api/v1/me/devices/${screen.deviceId}`)).json()).profile.transport.favourites.length)
      .toBeGreaterThan(0);
    await owner.close();
  });
});
