import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { defaultEnergy, finalSlotSchema, energySettingsSchema } from '../src/api/energy-types.js';
import { calculateFinal, tariffCatalog } from '../src/services/energy.js';
import { deviceFeed } from '../src/services/device-feed.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { updatePreferences } from '../src/services/preferences.js';
import { checkPriceAlerts } from '../src/services/electricity-tools.js';
import { z } from 'zod';
import fixture from '../tests/mocks/data/v10-fixes.json' with { type: 'json' };
const app = createApp(),
  second = request.agent(app).set('Origin', 'http://localhost:5173'),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  mode = config.MOCK_MODE;
let userId = '',
  secondId = '';
const settings = {
  ...defaultEnergy,
  contract: 'fixed' as const,
  fixedPriceCentsKwh: 7.25,
  sellerMarginCentsKwh: 2,
  monthlyConsumptionKwh: 250,
};
const electricity = z.object({
  energySettings: energySettingsSchema,
  current: finalSlotSchema.nullable(),
  prices: z.array(finalSlotSchema),
});
beforeAll(async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('No external network in pricing regressions')),
  );
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  userId = (
    await owner
      .post('/api/v1/auth/register')
      .send({
        email: 'v10-pricing@hommik.test',
        displayName: 'Pricing',
        password: 'Aurora-Pine-7294!',
      })
      .expect(201)
  ).body.user.id as string;
  secondId = (
    await second
      .post('/api/v1/auth/register')
      .send({
        email: 'v37-second-pricing@hommik.test',
        displayName: 'Second pricing account',
        password: 'Aurora-Pine-7294!',
      })
      .expect(201)
  ).body.user.id as string;
  await second
    .put('/api/v1/onboarding/steps/energy')
    .send({ data: { ...settings, paysForElectricity: true } })
    .expect(200);
}, 60000);
afterAll(async () => {
  if (userId) await db.user.delete({ where: { id: userId } });
  if (secondId) await db.user.deleteMany({ where: { id: secondId } });
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('keeps the explicit v10 fixture consistent with the shared verified tariff calculation', async () => {
  const catalog = await tariffCatalog(new Date(fixture.slot.from)),
    network = catalog.networks.find(
      (n) =>
        n.operator === fixture.energySettings.operator &&
        n.package === fixture.energySettings.package,
    )!;
  const result = calculateFinal(
    { from: fixture.slot.from, to: fixture.slot.to, price: fixture.slot.price },
    fixture.energySettings as typeof defaultEnergy,
    network,
    catalog.components,
  );
  expect(result.finalCentsKwh).toBeCloseTo(fixture.slot.finalCentsKwh, 10);
  for (const key of Object.keys(result.breakdown) as (keyof typeof result.breakdown)[])
    expect(result.breakdown[key]).toBeCloseTo(fixture.slot.breakdown[key], 10);
});
it('uses saved account energy settings consistently in authenticated slots, windows, preview and catalog samples', async () => {
  const prices = electricity.parse(
    (await second.get('/api/v1/electricity?day=today').expect(200)).body,
  );
  expect(prices.energySettings).toMatchObject({ contract: 'fixed', sellerMarginCentsKwh: 2 });
  const preview = (
    await second.post('/api/v1/onboarding/preview').send({ preferences: {} }).expect(200)
  ).body.electricity as unknown;
  expect(finalSlotSchema.parse(preview)).toEqual(prices.current);
  const features = (await second.get('/api/v1/catalog/features').expect(200)).body.features as {
    id: string;
    sample: unknown;
  }[];
  expect(finalSlotSchema.parse(features.find((f) => f.id === 'electricity')!.sample)).toEqual(
    prices.current,
  );
  const w = (await second.get('/api/v1/electricity/window?hours=1').expect(200)).body as {
    from: string;
    to: string;
    avgFinalCentsKwh: number;
    avgBreakdown: Record<string, number>;
  };
  const rows = prices.prices.filter((p) => p.from >= w.from && p.to <= w.to);
  const duration = Date.parse(w.to) - Date.parse(w.from);
  expect(w.avgFinalCentsKwh).toBeCloseTo(
    rows.reduce((sum, p) => sum + p.finalCentsKwh * (Date.parse(p.to) - Date.parse(p.from)), 0) /
      duration,
    10,
  );
  expect(Object.values(w.avgBreakdown).reduce((a, b) => a + b, 0)).toBeCloseTo(
    w.avgFinalCentsKwh,
    10,
  );
  await second.get('/api/v1/electricity/monthly-estimate').expect(200);
});
it('applies account settings to forecasts and both cost scenarios for a fixed contract', async () => {
  const official = electricity.parse(
    (await second.get('/api/v1/electricity?day=tomorrow').expect(200)).body,
  );
  const f = (await second.get('/api/v1/electricity/forecast?days=7').expect(200)).body as {
    slots: { from: string; finalCentsKwhP50: number }[];
  };
  const first = f.slots[0]!,
    same = official.prices.find((p) => p.from === first.from)!;
  expect(first.finalCentsKwhP50).toBeCloseTo(same.finalCentsKwh, 10);
  const best = (
    await second.get('/api/v1/electricity/forecast/best-days?hours=3&kwh=6').expect(200)
  ).body as { windows: { costEurP10: number; costEurP50: number; costEurP90: number }[] };
  expect(best.windows).toHaveLength(7);
  for (const w of best.windows) {
    expect(w.costEurP10).toBeCloseTo(w.costEurP50, 10);
    expect(w.costEurP90).toBeCloseTo(w.costEurP50, 10);
  }
});
it('prioritizes account settings and uses the same slot values in owner device scenes and alerts', async () => {
  const own = { ...settings, fixedPriceCentsKwh: 9, sellerMarginCentsKwh: 0.5 };
  await owner.put('/api/v1/me/energy-settings').send(own).expect(200);
  const prices = electricity.parse(
    (
      await owner
        .get('/api/v1/electricity?day=today')
        .set('Cookie', 'hommik_guest=' + 'f'.repeat(64))
        .expect(200)
    ).body,
  );
  expect(prices.energySettings.sellerMarginCentsKwh).toBe(0.5);
  await updatePreferences(userId, { features: { enabled: ['electricity'], hidden: [] } });
  const display = defaultDisplaySettings();
  display.scenes = display.scenes.filter((s) => s.type === 'electricity');
  const device = await db.device.create({
    data: {
      serialHash: 'v10-pricing-device',
      serialSuffix: 'V10P',
      tokenHash: 'v10-pricing-token',
      ownerId: userId,
      settings: display,
    },
  });
  const feed = await deviceFeed(device),
    scene = electricity.parse(feed.scenes.find((s) => s.type === 'electricity')!.data);
  const all = [
    ...prices.prices,
    ...electricity.parse((await owner.get('/api/v1/electricity?day=tomorrow').expect(200)).body)
      .prices,
  ];
  for (const slot of scene.prices) expect(slot).toEqual(all.find((p) => p.from === slot.from));
  const tomorrow = electricity.parse(
    (await owner.get('/api/v1/electricity?day=tomorrow').expect(200)).body,
  );
  const alert = await db.priceAlert.create({ data: { userId, thresholdCentsKwhWithVat: 1000 } });
  await checkPriceAlerts();
  const notice = await db.notification.findFirstOrThrow({ where: { alertId: alert.id } });
  expect(notice.body).toContain(
    Math.min(...tomorrow.prices.map((p) => p.finalCentsKwh)).toFixed(2) + ' s/kWh',
  );
  await db.device.delete({ where: { id: device.id } });
});
it('rejects legacy guest cookies instead of returning default personal data', async () => {
  for (const token of ['forged', 'f'.repeat(64)]) {
    const response = await request(app)
      .get('/api/v1/electricity')
      .set('Cookie', 'hommik_guest=' + token)
      .expect(401);
    expect(response.body.error.code).toBe('AUTH_REQUIRED');
    expect(response.headers['set-cookie']).toBeUndefined();
  }
});
