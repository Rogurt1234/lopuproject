import { expect, test, type Page } from '@playwright/test';
import { claimLink, fixture, frame, mockAgent } from './agent-mock';
import { watchProblems } from './support';

/** The design canvas inside the scaled display (the element that holds the screens). */
const canvas = (page: Page) => page.locator('h1.sr-only + div');

test.describe('display setup, portrait', () => {
  test.use({ viewport: { width: 720, height: 1280 } });

  test('first boot shows a calm starting screen', async ({ page }) => {
    const problems = watchProblems(page);
    await mockAgent(page, fixture('first_boot'));
    await page.goto('/ekraan');
    await expect(page.getByRole('heading', { name: 'Käivitan…' })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('step 1/2: a Wi-Fi code at least half the screen wide, the network, the fallback address and the cable note', async ({ page }) => {
    const problems = watchProblems(page);
    await mockAgent(page, fixture('wifi_setup'));
    await page.goto('/ekraan');
    await expect(page.getByText('1/2', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ühenda ekraan WiFi-ga' })).toBeVisible();
    const qr = page.getByRole('img', { name: /Hommik-7A42/ });
    const [code, screen] = await Promise.all([qr.boundingBox(), canvas(page).boundingBox()]);
    expect(code && screen && code.width >= screen.width / 2).toBe(true);
    await expect(page.getByText('Skanni telefoni kaameraga')).toBeVisible();
    await expect(page.getByText('Ekraani võrk: Hommik-7A42')).toBeVisible();
    await expect(page.getByText(/mine aadressile http:\/\/192\.168\.88\.1$/)).toBeVisible();
    await expect(page.getByText('Võrgukaabliga ühendatuna jääb see samm vahele')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('a failed attempt says what went wrong and what to do', async ({ page }) => {
    await mockAgent(page, fixture('error_wrong_password'));
    await page.goto('/ekraan');
    await expect(page.getByRole('alert')).toHaveText('Vale parool – proovi telefonis uuesti');
    await expect(page.getByRole('img', { name: /Hommik-7A42/ })).toBeVisible();
  });

  test('connecting lists its stages without inventing progress', async ({ page }) => {
    await mockAgent(page, fixture('connecting'));
    await page.goto('/ekraan');
    await expect(page.getByRole('heading', { name: 'Ühendan võrguga…' })).toBeVisible();
    await expect(page.getByText('kontrollin internetti')).toBeVisible();
  });

  test('step 2/2: the setup code, its short code and the address; a new code cross-fades in', async ({ page }) => {
    const problems = watchProblems(page);
    const agent = await mockAgent(page, fixture('online_unclaimed', { claimLink: claimLink() }));
    await page.goto('/ekraan');
    await expect(page.getByText('2/2', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Seadista oma telefonis' })).toBeVisible();
    await expect(page.getByText('K7Q-4MP')).toBeVisible();
    await expect(page.getByText('või ava hommik.example/alusta ja sisesta kood')).toBeVisible();
    agent.set(fixture('online_unclaimed', { claimLink: claimLink('M3X-9QT', 'next-token-000000000000') }));
    await expect(page.getByText('M3X-9QT')).toBeVisible();
    await expect(page.getByText('K7Q-4MP')).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test('an expired code is never shown', async ({ page }) => {
    await mockAgent(page, fixture('online_unclaimed', { claimLink: claimLink('OLD-0000', 'old-token-0000000000000', -1) }));
    await page.goto('/ekraan');
    await expect(page.getByText('Uuendan koodi…')).toBeVisible();
    await expect(page.getByText('OLD-0000')).toHaveCount(0);
    await expect(page.getByRole('img', { name: /seadistamise/ })).toHaveCount(0);
  });

  test('a code that expires while shown is replaced by the renewal note', async ({ page }) => {
    await mockAgent(page, fixture('online_unclaimed', { claimLink: { ...claimLink(), expiresAt: new Date(Date.now() + 4000).toISOString() } }));
    await page.goto('/ekraan');
    await expect(page.getByText('K7Q-4MP')).toBeVisible();
    await expect(page.getByText('Uuendan koodi…')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('K7Q-4MP')).toHaveCount(0);
  });

  test('when the phone opens the link the screen says so, then mirrors the draft live', async ({ page }) => {
    const opened = frame('setup.opened', { deviceId: 'sim-display', generation: 0, updatedAt: new Date().toISOString() });
    const agent = await mockAgent(page, fixture('online_unclaimed', { claimLink: claimLink() }), { frames: opened });
    await page.goto('/ekraan');
    await expect(page.getByRole('heading', { name: 'Seadistamine telefonis…' })).toBeVisible();
    agent.set(fixture('draft_preview', { claimLink: claimLink() }));
    const preview = page.getByRole('region', { name: /Eelvaade/ });
    await expect(preview).toBeVisible();
    await expect(preview.getByText('Tartu')).toBeVisible();
  });

  test('claimed: "Valmis", then the dashboard takes over', async ({ page }) => {
    const agent = await mockAgent(page, fixture('online_unclaimed', { claimLink: claimLink() }));
    await page.route('**/api/v1/devices/sim-display/**', (route) => route.fulfill({ status: 503, json: { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'test' } } }));
    await page.goto('/ekraan');
    await expect(page.getByText('K7Q-4MP')).toBeVisible();
    agent.set(fixture('claimed'));
    await expect(page.getByRole('heading', { name: 'Valmis' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Valmis' })).toHaveCount(0, { timeout: 8000 });
  });

  test('Wi-Fi lost on a paired screen: reconnecting, then the Wi-Fi code with the pairing kept', async ({ page }) => {
    const agent = await mockAgent(page, fixture('wifi_lost', { hotspot: null }));
    // The dashboard must not flash before the setup snapshot arrives: no feed is even requested.
    const feedReads: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/devices/')) feedReads.push(request.url());
    });
    await page.goto('/ekraan');
    await expect(page.getByRole('heading', { name: 'WiFi kadus – ühendan uuesti…' })).toBeVisible();
    agent.set(fixture('wifi_lost'));
    await expect(page.getByRole('heading', { name: 'Ühenda ekraan uuesti WiFi-ga' })).toBeVisible();
    await expect(page.getByText('Ekraan jääb sinu kontoga seotuks; uuesti on vaja ainult WiFi-t.')).toBeVisible();
    await expect(page.getByText('1/2', { exact: true })).toHaveCount(0);
    expect(feedReads).toEqual([]);
  });
});

test.describe('display setup, landscape and English', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('the Wi-Fi step in landscape keeps the code at least half the screen high', async ({ page }) => {
    await mockAgent(page, fixture('wifi_setup'));
    await page.goto('/ekraan');
    const qr = page.getByRole('img', { name: /Hommik-7A42/ });
    const [code, screen] = await Promise.all([qr.boundingBox(), canvas(page).boundingBox()]);
    expect(code && screen && code.height >= screen.height / 2).toBe(true);
    expect(code && screen && code.x > screen.x + screen.width / 2).toBe(true);
  });

  test('English', async ({ page }) => {
    await mockAgent(page, fixture('online_unclaimed', { claimLink: claimLink() }));
    await page.goto('/ekraan?lang=en');
    await expect(page.getByRole('heading', { name: 'Set up on your phone' })).toBeVisible();
    await expect(page.getByText('or open hommik.example/alusta and enter the code')).toBeVisible();
  });
});
