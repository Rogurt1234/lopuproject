import { beforeAll, afterAll, afterEach, it, expect } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createRule, evaluateAlertRules, updateRule } from '../src/services/alert-rules.js';
import { saveObservations } from '../src/services/maps/store.js';
import { writeCache } from '../src/services/cache.js';
const mode = config.MOCK_MODE;
let userId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  userId = (
    await db.user.create({
      data: {
        email: 'alert-evaluator@hommik.test',
        passwordHash: 'test-only-unused-hash',
        displayName: 'Alerts',
      },
    })
  ).id;
}, 60000);
afterEach(async () => {
  await db.alertRule.deleteMany({ where: { userId } });
  await db.notification.deleteMany({ where: { userId } });
  await db.geoEvent.deleteMany({ where: { externalId: { startsWith: 'v4-alert-eval-' } } });
});
afterAll(async () => {
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
async function event(id: string, lon = 25, severity = 75) {
  const now = new Date();
  await saveObservations('earthquakes', [
    {
      externalId: 'v4-alert-eval-' + id,
      title: 'Unique alert stormtest',
      geometry: { type: 'Point', coordinates: [lon, 59.7] },
      severity,
      startedAt: new Date(+now - 1000),
      updatedAt: new Date(+now + 1),
      expiresAt: new Date(+now + 3600000),
      source: 'usgs',
      sourceUrl: 'https://earthquake.usgs.gov/',
      countries: ['EE'],
      data: {},
    },
  ]);
}
it.each(['layer', 'country', 'keyword'] as const)(
  'evaluates %s conditions and persists deduplication across runs',
  async (type) => {
    const params =
      type === 'layer'
        ? { layer: 'earthquakes', bbox: [24, 59, 26, 61] }
        : type === 'country'
          ? { iso2: 'EE' }
          : { keyword: 'stormtest' };
    const rule = await createRule(userId, { type, params, minSeverity: 70 });
    await event(type);
    await Promise.all([evaluateAlertRules(userId), evaluateAlertRules()]);
    expect(await db.notification.count({ where: { userId, ruleId: rule.id } })).toBe(1);
    expect((await evaluateAlertRules(userId)).created).toBe(0);
    await event(type, 25, 99);
    expect((await evaluateAlertRules(userId)).created).toBe(1);
    await updateRule(userId, rule.id, { enabled: false });
    await event(type + 'disabled');
    expect((await evaluateAlertRules(userId)).created).toBe(0);
  },
);
it('does not alert for an out-of-bounds feature or a source marked unavailable', async () => {
  await createRule(userId, {
    type: 'layer',
    params: { layer: 'earthquakes', bbox: [24, 59, 26, 61] },
    minSeverity: 50,
  });
  await event('outside', 30);
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  await db.dataSourceState.update({ where: { id: 'usgs' }, data: { available: false } });
  await event('unavailable');
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  await db.dataSourceState.update({ where: { id: 'usgs' }, data: { available: true } });
});
it('triggers an identified interconnector capacity outage, rearms on normal and notifies on recurrence', async () => {
  const rule = await createRule(userId, {
    type: 'interconnector',
    params: { id: 'estlink-2', statuses: ['outage'] },
  });
  const capacity = async (value: number) =>
    writeCache(
      'v4:baltic:capacity:fi',
      {
        success: true,
        data: [
          {
            timestamp: Math.floor(Date.now() / 1000),
            in_ntc: value,
            out_ntc: value,
            in_atc: value,
            out_atc: value,
          },
        ],
      },
      60000,
      'fixture',
    );
  await capacity(0);
  expect((await evaluateAlertRules(userId)).created).toBe(1);
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  await capacity(1016);
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  await capacity(0);
  expect((await evaluateAlertRules(userId)).created).toBe(1);
  expect(await db.notification.count({ where: { userId, ruleId: rule.id } })).toBe(2);
});
it('evaluates negative-capable electricity thresholds in VAT-inclusive cents per kWh', async () => {
  const rule = await createRule(userId, {
    type: 'price',
    params: { kind: 'electricity', direction: 'below', threshold: 100000 },
    minSeverity: 100,
  });
  expect((await evaluateAlertRules(userId)).created).toBe(1);
  const notification = await db.notification.findFirstOrThrow({
    where: { userId, ruleId: rule.id },
  });
  expect(notification.severity).toBe(100);
  expect(notification.data).toHaveProperty('finalCentsKwh');
  expect((await evaluateAlertRules(userId)).created).toBe(0);
});
