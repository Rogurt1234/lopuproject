import { beforeAll, afterAll, expect, it } from 'vitest';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import {
  createBroadcast,
  cancelBroadcast,
  deliverBroadcasts,
} from '../src/services/admin/broadcasts.js';
import { closeStreams, publishStream } from '../src/services/stream.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
const viewer = authenticatedRequests();

let server: Server,
  base = '',
  ownerId = '',
  deviceId = '',
  token = '';
const prefix = 'v11-stream-' + randomUUID();
const text = (value: string) => ({ et: value, en: value });
const marker = () => ({
  area: 'ee',
  date: new Date().toISOString().slice(0, 10),
  resolutionMinutes: 15,
  slotCount: 96,
  updatedAt: new Date().toISOString(),
  stale: false,
});
beforeAll(async () => {
  await seed();
  ownerId = (
    await db.user.create({
      data: {
        email: prefix + '@hommik.test',
        displayName: 'Stream test',
        passwordHash: 'no-login-test-account',
        role: 'admin',
        emailVerified: true,
      },
    })
  ).id;
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, ownerId);
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  closeStreams();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await deliverBroadcasts();
  await db.adminBroadcast.deleteMany({ where: { authorId: ownerId } });
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: ownerId } });
  await db.$disconnect();
});
async function replay(cursor: number, through: number, credential?: string) {
  const abort = new AbortController();
  try {
    const response = await fetch(base + '/api/v1/stream', {
      headers: {
        'Last-Event-ID': String(cursor),
        ...(credential ? { Authorization: 'Bearer ' + credential } : { Cookie: viewer.cookie() }),
      },
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6000)]),
    });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    let result = '';
    while (!result.includes(`id: ${through}\n`)) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Replay ended early');
      result += new TextDecoder().decode(chunk.value);
    }
    return result;
  } finally {
    abort.abort();
  }
}
it('replays active broadcasts only to their device, preserving cancellation, expiry and ownership boundaries', async () => {
  const checkpoint = await publishStream('electricity.published', marker());
  const make = async (label: string) => {
    const result = await createBroadcast(ownerId, {
      target: { kind: 'selected', deviceIds: [deviceId] },
      text: text(label),
      expiresAt: new Date(Date.now() + 600000).toISOString(),
    });
    await deliverBroadcasts();
    return result.broadcast.id;
  };
  await make('PREVIOUS_GENERATION');
  await unpairDevice(deviceId, ownerId);
  await pairDevice((await pairingCode(deviceId)).code, ownerId);
  const cancelled = await make('CANCELLED_BROADCAST');
  await cancelBroadcast(ownerId, cancelled);
  const expired = await make('EXPIRED_BROADCAST');
  await db.adminBroadcast.update({ where: { id: expired }, data: { expiresAt: new Date(0) } });
  await make('ACTIVE_BROADCAST');
  const through = await publishStream('electricity.published', marker());
  const own = await replay(checkpoint.id, through.id, token);
  expect(own).toContain('ACTIVE_BROADCAST');
  for (const hidden of ['PREVIOUS_GENERATION', 'CANCELLED_BROADCAST', 'EXPIRED_BROADCAST'])
    expect(own).not.toContain(hidden);
  expect(await replay(checkpoint.id, through.id)).not.toContain('device.broadcast');
});
