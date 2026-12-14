import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { refreshHomeConnections } from '../src/services/home-runtime.js';
import { sealIntegration } from '../src/services/integration-crypto.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
const prefix = 'home-refresh-' + randomUUID();
const initial = { MOCK_MODE: config.MOCK_MODE, HOMMIK_ENVIRONMENT: config.HOMMIK_ENVIRONMENT };
const integrationIds = [prefix + '-ha', prefix + '-shelly'];
beforeAll(async () => {
  config.MOCK_MODE = true;
  config.HOMMIK_ENVIRONMENT = prefix;
  invalidateFeatureRules();
  await db.user.create({
    data: {
      id: prefix,
      email: prefix + '@hommik.test',
      displayName: 'Refresh tests',
      passwordHash: 'no-login-test-account',
      emailVerified: true,
    },
  });
  for (const [index, kind] of (['homeassistant', 'shelly'] as const).entries()) {
    const id = integrationIds[index]!;
    await db.homeIntegration.create({
      data: {
        id,
        userId: prefix,
        key: id,
        kind,
        name: kind,
        transport: 'public',
        url: `https://${kind}.example.org`,
        secret: sealIntegration({ value: 'fixture-only-test-token' }, `home:${prefix}:${id}`),
        config: {},
        connected: true,
        automationReady: true,
        origin: 'fixture',
        lastSuccessAt: new Date(Date.now() - 60000),
      },
    });
  }
});
afterAll(async () => {
  vi.restoreAllMocks();
  Object.assign(config, initial);
  invalidateFeatureRules();
  await db.user.deleteMany({ where: { id: prefix } });
  await db.$disconnect();
});
it('refreshes two providers for one owner independently and deduplicates retries within the same bucket', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  const outbound = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('No external test requests.'));
  await refreshHomeConnections();
  const before = await db.homeAction.findMany({
    where: { userId: prefix },
    orderBy: { id: 'asc' },
  });
  expect(before).toHaveLength(2);
  expect(before.map((row) => row.integrationId).sort()).toEqual([...integrationIds].sort());
  expect(new Set(before.map((row) => row.requestKey)).size).toBe(2);
  await db.homeAction.updateMany({
    where: { userId: prefix },
    data: { status: 'succeeded', finishedAt: new Date() },
  });
  await refreshHomeConnections();
  const after = await db.homeAction.findMany({ where: { userId: prefix }, orderBy: { id: 'asc' } });
  expect(after.map((row) => row.id)).toEqual(before.map((row) => row.id));
  expect(after.every((row) => row.status === 'succeeded')).toBe(true);
  expect(outbound).not.toHaveBeenCalled();
});
