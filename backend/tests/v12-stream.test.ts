import { beforeAll, afterAll, expect, it } from 'vitest';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { registerDevice, pairingCode, pairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { closeStreams, publishStream } from '../src/services/stream.js';
import { withFeatureSubject, invalidateFeatureRules } from '../src/services/flags/index.js';
import { CITIES } from '../src/db/seed.js';
import { INSTRUMENTS } from '../src/db/symbols.js';

const prefix = 'v12-stream-' + randomUUID(),
  subjects: { userId: string; deviceId: string; token: string }[] = [];
const initialEnvironment = config.HOMMIK_ENVIRONMENT;
let server: Server,
  base = '';
beforeAll(async () => {
  config.HOMMIK_ENVIRONMENT = 'stream-flags-test';
  await db.city.createMany({
    data: CITIES.filter(({ id }) => id === 'tallinn'),
    skipDuplicates: true,
  });
  await db.instrument.createMany({
    data: INSTRUMENTS.filter(({ symbol }) => symbol === 'AAPL'),
    skipDuplicates: true,
  });
  for (let index = 0; index < 2; index++) {
    const userId = (
      await db.user.create({
        data: {
          email: prefix + index + '@hommik.test',
          displayName: 'Stream flags',
          passwordHash: 'no-login-test-account',
        },
      })
    ).id;
    const device = await registerDevice(prefix + index, defaultDisplaySettings());
    await pairDevice((await pairingCode(device.deviceId)).code, userId);
    subjects.push({ userId, deviceId: device.deviceId, token: device.deviceToken });
  }
  await db.featureFlag.create({
    data: {
      key: 'data.markets',
      environment: 'stream-flags-test',
      scopeType: 'user',
      scopeId: subjects[0]!.userId,
      enabled: false,
    },
  });
  invalidateFeatureRules();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  closeStreams();
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await db.featureFlag.deleteMany({ where: { environment: 'stream-flags-test' } });
  await db.device.deleteMany({ where: { id: { in: subjects.map((row) => row.deviceId) } } });
  await db.user.deleteMany({ where: { id: { in: subjects.map((row) => row.userId) } } });
  config.HOMMIK_ENVIRONMENT = initialEnvironment;
  invalidateFeatureRules();
  await db.$disconnect();
});
it('evaluates live delivery for each viewer rather than the publisher’s async context', async () => {
  const aborts = subjects.map(() => new AbortController());
  try {
    const readers = await Promise.all(
      subjects.map(async (subject, index) => {
        const response = await fetch(base + '/api/v1/stream?symbols=AAPL', {
          headers: { Authorization: 'Bearer ' + subject.token },
          signal: AbortSignal.any([aborts[index]!.signal, AbortSignal.timeout(6000)]),
        });
        expect(response.status).toBe(200);
        const reader = response.body!.getReader();
        await reader.read();
        return reader;
      }),
    );
    const now = new Date().toISOString();
    await withFeatureSubject({ userId: subjects[0]!.userId }, () =>
      publishStream(
        'price.tick',
        {
          symbol: 'AAPL',
          price: 123,
          currency: 'USD',
          time: now,
          live: false,
          provider: 'test',
          updatedAt: now,
          stale: false,
        },
        'AAPL',
      ),
    );
    const marker = await publishStream('electricity.published', {
      area: 'ee',
      date: now.slice(0, 10),
      resolutionMinutes: 15,
      slotCount: 96,
      updatedAt: now,
      stale: false,
    });
    const results = await Promise.all(
      readers.map(async (reader) => {
        let text = '';
        while (!text.includes(`id: ${marker.id}\n`)) {
          const chunk = await reader.read();
          if (chunk.done) throw new Error('Stream closed before marker');
          text += new TextDecoder().decode(chunk.value);
        }
        return text;
      }),
    );
    expect(results[0]).not.toContain('event: price.tick');
    expect(results[1]).toContain('event: price.tick');
  } finally {
    for (const abort of aborts) abort.abort();
  }
});
