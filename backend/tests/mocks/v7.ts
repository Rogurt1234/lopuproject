import type { Prisma } from '@prisma/client';
import { config } from '../../src/config.js';
import { db } from '../../src/db/client.js';
import { defaultDisplaySettings, deviceHealthSchema } from '../../src/api/device-types.js';
import { tokenHash } from '../../src/services/account-security.js';
import { writeCache } from '../../src/services/cache.js';
import raw from './data/v7.json' with { type: 'json' };
import { seedEnergy } from '../../src/db/energy-seed.js';
import { seedChokepoints } from '../../src/db/chokepoints.js';
import { saveObservations, feature } from '../../src/services/maps/store.js';
import { replaceTraffic } from '../../src/services/maps/traffic.js';
import deviceUpdates from './data/v10-device.json' with { type: 'json' };
import { publishDeviceStream } from '../../src/services/stream.js';
export async function loadV7Fixtures() {
  if (config.NODE_ENV !== 'test' && config.NODE_ENV !== 'test')
    throw new Error('V5–V7 fixtures require isolated mock/test mode.');
  await seedEnergy();
  await seedChokepoints();
  const owner = await db.user.update({
    where: { email: 'maps@hommik.example' },
    data: { role: 'admin', emailVerified: true },
  });
  await db.notification.upsert({
    where: { id: 'fixture-digest-notification' },
    create: {
      id: 'fixture-digest-notification',
      userId: owner.id,
      type: 'digest',
      title: 'Demo: hommikukokkuvõte on valmis',
      body: '2026-11-30',
      deliveryDate: '2026-11-30',
      data: { date: '2026-11-30' },
    },
    update: {},
  });
  await db.device.upsert({
    where: { id: raw.registration.deviceId },
    create: {
      id: raw.registration.deviceId,
      serialHash: tokenHash('serial:fixture-display-DEMO'),
      serialSuffix: 'DEMO',
      tokenHash: tokenHash(raw.registration.deviceToken),
      ownerId: owner.id,
      generation: 1,
      name: raw.device.name,
      room: raw.device.room,
      settings: defaultDisplaySettings() as Prisma.InputJsonValue,
      health: deviceHealthSchema.parse(raw.health) as Prisma.InputJsonValue,
      lastSeenAt: new Date(),
    },
    update: {},
  });
  await db.deviceRelease.upsert({
    where: { id: raw.release.id },
    create: { ...raw.release, rolloutPercent: 0, createdAt: new Date() },
    update: {},
  });
  await writeCache('v4:layer:flights:global', [], 86400000, 'fixture');
  const now = new Date();
  await saveObservations('ships', [
    {
      externalId: 'fixture-singapore-vessel',
      title: 'Demo Singapore cargo',
      geometry: { type: 'Point', coordinates: [103.85, 1.25] },
      severity: 0,
      startedAt: now,
      endedAt: now,
      updatedAt: now,
      expiresAt: new Date(+now + 3600000),
      source: 'aisstream',
      sourceUrl: 'https://aisstream.io/',
      countries: [],
      data: { mmsi: '563000001', shipType: 70, flag: 'SG', speedKnots: 10, heading: 90 },
    },
    {
      externalId: 'fixture-panama-vessel',
      title: 'Demo Panama tanker',
      geometry: { type: 'Point', coordinates: [-79.6, 9.1] },
      severity: 0,
      startedAt: now,
      endedAt: now,
      updatedAt: now,
      expiresAt: new Date(+now + 3600000),
      source: 'aisstream',
      sourceUrl: 'https://aisstream.io/',
      countries: [],
      data: { mmsi: '352000001', shipType: 80, flag: 'PA', speedKnots: 7, heading: 180 },
    },
  ]);
  for (const layer of ['ships', 'flights'] as const)
    replaceTraffic(
      layer,
      (await db.geoEvent.findMany({ where: { layer, expiresAt: { gt: now } } })).map(feature),
    );
  const update = deviceUpdates.stream['device.feed.updated'];
  await publishDeviceStream(
    'device.feed.updated',
    { ...update, updatedAt: now.toISOString() },
    update.deviceId,
    update.generation,
  );
}
