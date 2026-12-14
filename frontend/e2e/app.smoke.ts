import { expect, test } from '@playwright/test';
import { registerAccount, trackApi, watchProblems } from './support';

const SIGNED_IN_ROUTES = [
  '/',
  '/hommik',
  '/uudised',
  '/maailm',
  '/kaart',
  '/turud',
  '/turud/AAPL',
  '/signaalid',
  '/portfell',
  '/elekter',
  '/liikumine',
  '/kodu',
  '/seaded',
  '/seaded/seadmed',
  '/teavitused',
  '/salvestatud',
];

test('a signed-out visitor sees the introduction and no failed reads', async ({ page }) => {
  const problems = watchProblems(page, [/^\/api\/v1\/auth\/me$/]);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Loo konto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Logi sisse' }).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('every main page loads for a new account without errors', async ({ page, context, baseURL }) => {
  await registerAccount(context, baseURL ?? '');
  const problems = watchProblems(page);
  const settle = trackApi(page);
  for (const route of SIGNED_IN_ROUTES) {
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();
    expect.soft(await settle(), `${route} keeps requesting`).toBe(true);
    // Every skeleton resolves (to data, an empty state or an error note); a broken page shows its error text in <main>.
    await expect.soft(page.locator('main [aria-busy="true"]'), `${route} still loading`).toHaveCount(0, { timeout: 12_000 });
    const text = await page.locator('main').innerText();
    expect.soft(text, `${route} shows an error`).not.toMatch(/Midagi läks valesti|Lehte ei õnnestunud/);
  }
  expect(problems).toEqual([]);
});
