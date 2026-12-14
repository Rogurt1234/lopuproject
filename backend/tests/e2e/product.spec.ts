import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
test('register, complete onboarding and return to dashboard; later login never opens onboarding', async ({
  page,
}) => {
  const email = `browser-${randomUUID()}@example.com`,
    password = 'Browser-8!Cedar_River_72';
  await page.goto('/registreeru');
  await page.locator('input[name=displayName]').fill('Browser test');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/alusta/);
  await page.goto('/alusta?samm=done');
  await page
    .getByRole('button', { name: /Ava|Open/i })
    .last()
    .click();
  await expect(page).toHaveURL('http://127.0.0.1:4180/');
  await page.request.post('/api/v1/auth/logout', { headers: { Origin: 'http://127.0.0.1:4180' } });
  await page.goto('/login');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL('http://127.0.0.1:4180/');
  await expect(page.locator('#step-title')).toHaveCount(0);
});
test('browser API pairs an unowned display and receives its owner-specific feed', async ({
  request,
}) => {
  await request.post('/api/v1/auth/login', {
    data: { email: 'maps@hommik.example', password: 'screen-test-password-2026!' },
  });
  const registration = await request.post('/api/v1/devices/register', {
    headers: { Origin: 'http://127.0.0.1:4180' },
    data: { hardwareSerial: 'browser-' + randomUUID() },
  });
  expect(registration.status()).toBe(201);
  const { deviceId, deviceToken } = await registration.json();
  const code = await request.post('/api/v1/devices/pairing-code', {
    headers: { Authorization: 'Bearer ' + deviceToken },
  });
  const pairing = await code.json();
  expect(
    (
      await request.post('/api/v1/devices/pair', {
        headers: { Origin: 'http://127.0.0.1:4180' },
        data: { code: pairing.code },
      })
    ).ok(),
  ).toBeTruthy();
  const feed = await request.get('/api/v1/devices/' + deviceId + '/feed', {
    headers: { Authorization: 'Bearer ' + deviceToken },
  });
  expect(feed.ok()).toBeTruthy();
  expect((await feed.json()).scenes.length).toBeGreaterThan(0);
});
test('final electricity price includes network, dated fees and VAT', async ({ request }) => {
  const response = await request.get('/api/v1/electricity?day=today'),
    data = await response.json();
  expect(response.ok()).toBeTruthy();
  for (const slot of data.prices) {
    const b = slot.breakdown,
      ex =
        b.energy +
        b.sellerMargin +
        b.network +
        b.renewable +
        b.supplySecurity +
        b.balancing +
        b.excise;
    expect(b.vat).toBeCloseTo(ex * 0.24, 7);
    expect(slot.finalCentsKwh).toBeCloseTo(ex * 1.24, 7);
  }
});
test('wall agent forwards canonical capabilities and Money feedback to the actual test backend', async ({
  page,
}) => {
  const local = 'http://127.0.0.1:8788',
    media = 'application/vnd.hommik.v2+json';
  await page.goto(local + '/ekraan');
  const capabilities = await page.request.get(local + '/api/v1/capabilities?pageSize=200', {
    headers: { Accept: media },
  });
  expect(capabilities.status()).toBe(200);
  expect(capabilities.headers()['content-type']).toContain(media);
  expect(capabilities.headers()['x-hommik-generation']).toBe('1');
  expect((await capabilities.json()).data.context).toMatchObject({
    kind: 'device',
    deviceId: 'fixture-wall-display',
    userId: null,
    paired: true,
  });
  const electricity = await page.request.get(local + '/api/v1/electricity?day=today');
  expect(electricity.status()).toBe(200);
  const slot = (await electricity.json()).prices[0];
  const expectedPrice = {
    amount: slot.finalCentsKwh,
    currency: 'EUR',
    unit: 'c/kWh',
    incVat: null,
  };
  const reported = await page.request.post(
    local + '/api/v1/devices/fixture-wall-display/feedback',
    {
      headers: { Origin: local, Accept: media, 'Content-Type': media, 'X-Hommik-Generation': '1' },
      data: {
        requestId: randomUUID(),
        itemType: 'electricity',
        itemId: slot.from,
        issue: 'price',
        comment: 'Isolated wall proxy protocol test.',
        context: {
          title: null,
          sourceId: null,
          expectedCategory: null,
          expectedCountry: null,
          expectedPrice,
        },
      },
    },
  );
  expect(reported.status(), await reported.text()).toBe(201);
  expect((await reported.json()).data.feedback.context.expectedPrice).toEqual(expectedPrice);
});
test('simulated display rotates feed scenes and uses the agent cache during a network outage', async ({
  page,
}) => {
  await page.goto('http://127.0.0.1:8788/ekraan');
  await expect
    .poll(() => page.locator('#scene').getAttribute('data-sequence'), { timeout: 30000 })
    .not.toBe('0');
  const initial = Number(await page.locator('#scene').getAttribute('data-sequence'));
  await expect
    .poll(async () => Number(await page.locator('#scene').getAttribute('data-sequence')))
    .toBeGreaterThan(initial);
  await page.request.post('http://127.0.0.1:8790/offline');
  await page.evaluate(async () => {
    const s = await fetch('/local/status').then((r) => r.json());
    await fetch('/api/v1/devices/' + s.deviceId + '/feed');
  });
  await expect.poll(() => page.locator('#offline').innerText()).toContain('Ühendus puudub');
  await page.request.post('http://127.0.0.1:8790/online');
});
