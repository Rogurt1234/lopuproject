import { afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { resetAllAccounts, accountResetPlan } from '../src/services/reset-accounts.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';

afterAll(() => db.$disconnect());
it('resets owned descendants and private caches, revokes pairing generations, preserves shared data', async () => {
  const suffix = randomUUID();
  const city = await db.city.upsert({
    where: { id: 'tallinn' },
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    update: {},
  });
  const user = await db.user.create({
    data: {
      email: suffix + '@reset.test',
      passwordHash: 'unusable-test-hash',
      displayName: 'Private owner',
    },
  });
  const device = await db.device.create({
    data: {
      serialHash: suffix,
      serialSuffix: 'reset',
      tokenHash: suffix,
      ownerId: user.id,
      name: 'Private name',
      room: 'Private room',
      settings: defaultDisplaySettings(),
      generation: 4,
    },
  });
  await db.questionnaire.create({
    data: {
      userId: user.id,
      answers: {
        name: { answer: 'Private owner', skipped: false, answeredAt: new Date().toISOString() },
      },
    },
  });
  await db.loanSettings.create({
    data: { userId: user.id, value: { enabled: true, balanceEur: 123000 } },
  });
  await db.pairingCode.create({
    data: { hash: suffix, deviceId: device.id, expiresAt: new Date(Date.now() + 60000) },
  });
  await db.adminAudit.create({
    data: { actorId: user.id, method: 'PUT', action: 'test', requestId: suffix },
  });
  await db.devicePlan.create({
    data: {
      deviceId: device.id,
      generation: 4,
      cacheKey: suffix,
      payload: { private: true },
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await db.apiCache.createMany({
    data: ['weather:reset-test', 'screen:' + user.id].map((key) => ({
      key,
      payload: {},
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    })),
  });
  await db.streamMessage.createMany({
    data: [
      { type: 'event.updated', payload: {} },
      {
        type: 'notification',
        payload: { private: true },
        recipientDeviceId: device.id,
        deviceGeneration: 4,
      },
    ],
  });
  const articles = await db.article.count();
  expect((await accountResetPlan()).find((r) => r.table === 'User')!.deleteCount).toBeGreaterThan(
    0,
  );
  expect(await db.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  const result = await resetAllAccounts();
  expect(result.after.every((row) => row.deleteCount === 0)).toBe(true);
  expect(await db.device.findUniqueOrThrow({ where: { id: device.id } })).toMatchObject({
    ownerId: null,
    generation: 5,
    name: 'Hommik',
    room: null,
    health: null,
  });
  expect(await db.apiCache.findUnique({ where: { key: 'weather:reset-test' } })).not.toBeNull();
  expect(await db.city.findUnique({ where: { id: city.id } })).not.toBeNull();
  expect(await db.article.count()).toBe(articles);
  expect(
    await db.streamMessage.count({ where: { recipientDeviceId: null, recipientUserId: null } }),
  ).toBeGreaterThan(0);
  // Repeatability is part of recovery: no users are recreated on a second reset.
  expect((await resetAllAccounts()).after.every((row) => row.deleteCount === 0)).toBe(true);
});
