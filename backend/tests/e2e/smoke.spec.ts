import { test, expect } from '@playwright/test';

test('a paired Pi agent renders the local shell and requests its feed from the API', async ({
  page,
}) => {
  const shell = await page.goto('http://127.0.0.1:8788/ekraan');
  expect(shell?.status()).toBe(200);
  await expect(async () => {
    const feed = await page.request.get(
      'http://127.0.0.1:8788/api/v1/devices/fixture-wall-display/feed',
    );
    expect(feed.status(), await feed.text()).toBe(200);
    const body = await feed.json();
    expect(body.scenes.length).toBeGreaterThan(0);
    expect(body.generation).toBe(1);
  }).toPass({ timeout: 15_000 });
});
