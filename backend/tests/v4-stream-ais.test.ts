import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { AisService, purgeAis, shipStats } from '../src/services/maps/ais.js';
import { publishStream, closeStreams } from '../src/services/stream.js';
import { serializeNotification } from '../src/services/notifications.js';
import { reserveFlightRequest } from '../src/services/maps/flights.js';
import WebSocket, { WebSocketServer } from 'ws';
import { setTimeout as delay } from 'node:timers/promises';
let server: Server,
  base = '',
  owner = '',
  other = '',
  cookie = '',
  otherCookie = '';
const mode = config.MOCK_MODE,
  connections: AbortController[] = [];
async function open(last: number, session = '') {
  const controller = new AbortController();
  connections.push(controller);
  return fetch(`${base}/api/v1/stream?symbols=AAPL`, {
    headers: { 'Last-Event-ID': String(last), ...(session ? { Cookie: session } : {}) },
    signal: controller.signal,
  });
}
async function through(response: Response, id: number) {
  const reader = response.body!.getReader();
  let text = '';
  const timer = setTimeout(() => {
    void reader.cancel();
  }, 5000);
  try {
    while (!text.includes(`id: ${id}\n`)) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Expected SSE frame');
      text += new TextDecoder().decode(chunk.value);
    }
    return text;
  } finally {
    clearTimeout(timer);
    await reader.cancel();
  }
}
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const a = server.address();
  if (!a || typeof a === 'string') throw new Error('No port');
  base = `http://127.0.0.1:${a.port}`;
  for (const email of ['v4-stream@hommik.test', 'v4-observer@hommik.test']) {
    const r = await fetch(base + '/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'v4-stream-private-password',
        displayName: 'Reader',
      }),
    });
    const j = (await r.json()) as { user: { id: string } };
    const session = r.headers
      .getSetCookie()
      .map((v) => v.split(';')[0])
      .join('; ');
    if (!owner) {
      owner = j.user.id;
      cookie = session;
    } else {
      other = j.user.id;
      otherCookie = session;
    }
  }
});
afterEach(() => {
  for (const c of connections.splice(0)) c.abort();
  closeStreams();
  vi.restoreAllMocks();
});
afterAll(async () => {
  config.MOCK_MODE = mode;
  closeStreams();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});
const publicPayload = () => ({
  area: 'ee',
  date: new Date().toISOString().slice(0, 10),
  resolutionMinutes: 15,
  slotCount: 96,
  updatedAt: new Date().toISOString(),
  stale: false,
});
it('keeps alert SSE private during replay and live fanout, across reconnects', async () => {
  const start = await publishStream('electricity.published', publicPayload(), undefined, 'fixture');
  const notification = await db.notification.create({
    data: {
      userId: owner,
      type: 'keyword',
      title: 'Private keyword',
      body: 'Only the owner may read this.',
      deliveryDate: new Date().toISOString().slice(0, 10),
    },
  });
  const payload = {
    ruleId: 'test-rule',
    notification: serializeNotification(notification),
    updatedAt: new Date().toISOString(),
    stale: false,
  };
  await expect(publishStream('alert.triggered', payload)).rejects.toThrow('recipient');
  const privateFrame = await publishStream('alert.triggered', payload, undefined, 'fixture', owner);
  const end = await publishStream('electricity.published', publicPayload(), undefined, 'fixture');
  const ownText = await through(await open(start.id, cookie), end.id);
  expect(ownText).toContain(`id: ${privateFrame.id}\n`);
  expect(ownText).toContain('Private keyword');
  const otherText = await through(await open(start.id, otherCookie), end.id);
  expect(otherText).not.toContain('Private keyword');
  expect(otherText).not.toContain('alert.triggered');
  const anonymous = await open(start.id);
  expect(anonymous.status).toBe(401);
  expect(await anonymous.text()).not.toContain('Private keyword');
  const reconnected = await through(await open(privateFrame.id, cookie), end.id);
  expect(reconnected).not.toContain(`id: ${privateFrame.id}\n`);
  const live = await open(end.id, cookie);
  const next = await publishStream('alert.triggered', payload, undefined, 'fixture', owner);
  expect(await through(live, next.id)).toContain(`id: ${next.id}\n`);
});
it('ends a private stream when its user logs out', async () => {
  const response = await fetch(base + '/api/v1/stream', { headers: { Cookie: otherCookie } }),
    reader = response.body!.getReader();
  let initial = '';
  while (!initial.includes('event: notification.unread\n')) {
    const chunk = await reader.read();
    if (chunk.done) throw new Error('Stream closed before unread snapshot');
    initial += new TextDecoder().decode(chunk.value);
  }
  await fetch(base + '/api/v1/auth/logout', {
    method: 'POST',
    headers: { Cookie: otherCookie, Origin: config.PUBLIC_APP_URL },
  });
  const result = await reader.read();
  expect(result.done).toBe(true);
  expect(other).toBeTruthy();
});
it('persists only the latest global vessel position and purges after 60 minutes without losing 24h counts', async () => {
  const service = new AisService(),
    now = new Date(),
    mmsi = '276123456';
  const frame = (at: Date, lon = 25) => ({
    MessageType: 'PositionReport',
    MetaData: { MMSI: mmsi, ShipName: 'TEST CARGO', time_utc: at.toISOString() },
    Message: { PositionReport: { Latitude: 59.7, Longitude: lon, Sog: 10, Cog: 90 } },
  });
  expect(
    service.accept({
      MessageType: 'ShipStaticData',
      MetaData: { MMSI: mmsi },
      Message: { ShipStaticData: { Type: 70, Name: 'TEST CARGO' } },
    }),
  ).toBe(true);
  service.accept(frame(new Date(+now - 60000)));
  await service.flush();
  service.accept(frame(new Date(+now - 30000), 25.1));
  await service.flush();
  expect((await db.aisVessel.findUniqueOrThrow({ where: { mmsi } })).lon).toBe(25.1);
  service.accept(frame(new Date(+now - 45000), 25.2));
  await service.flush();
  expect((await db.aisVessel.findUniqueOrThrow({ where: { mmsi } })).lon).toBe(25.1);
  expect(await db.geoEvent.count({ where: { layer: 'ships', externalId: mmsi } })).toBe(1);
  expect((await shipStats()).byType.some((t) => t.code === 70 && t.count > 0)).toBe(true);
  await purgeAis(new Date(+now + 3600_000));
  expect(await db.aisVessel.findUnique({ where: { mmsi } })).toBeNull();
  expect(await db.geoEvent.count({ where: { layer: 'ships', externalId: mmsi } })).toBe(0);
  expect(await db.shipPresence.count({ where: { mmsi } })).toBe(1);
  await purgeAis(new Date(+now + 26 * 3600_000));
  expect(await db.shipPresence.count({ where: { mmsi } })).toBe(0);
  service.stop();
});
it('persists the anonymous flight request budget and minimum interval across callers', async () => {
  const now = new Date('2040-01-01T00:00:00Z');
  await db.dataSourceState.update({
    where: { id: 'opensky' },
    data: { nextRequestAt: null, requestCount: 98, requestDay: '2040-01-01' },
  });
  try {
    expect(await reserveFlightRequest(now)).toBe(true);
    expect(await reserveFlightRequest(now)).toBe(false);
    expect(await reserveFlightRequest(new Date(+now + 864000))).toBe(true);
    expect(await reserveFlightRequest(new Date(+now + 86400_000 - 1))).toBe(false);
    expect(await reserveFlightRequest(new Date(+now + 86400_000))).toBe(true);
  } finally {
    await db.dataSourceState.update({
      where: { id: 'opensky' },
      data: { requestCount: 0, nextRequestAt: null },
    });
  }
});
async function eventually(check: () => Promise<boolean>) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await delay(20);
  }
  throw new Error('Expected asynchronous AIS state');
}
it('allows one atomic flight reservation across concurrent viewport requests', async () => {
  const now = new Date('2041-01-01T00:00:00Z');
  await db.dataSourceState.update({
    where: { id: 'opensky' },
    data: { requestDay: null, requestCount: 0, nextRequestAt: null },
  });
  const claims = await Promise.all(Array.from({ length: 8 }, () => reserveFlightRequest(now)));
  expect(claims.filter(Boolean)).toHaveLength(1);
  expect(
    (await db.dataSourceState.findUniqueOrThrow({ where: { id: 'opensky' } })).requestCount,
  ).toBe(1);
});
it('authenticates a global AIS subscription, flushes frames, reconnects and shuts down cleanly', async () => {
  const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(wss, 'listening');
  const a = wss.address();
  if (!a || typeof a === 'string') throw new Error('No websocket port');
  const subscriptions: Record<string, unknown>[] = [],
    sockets: WebSocket[] = [];
  wss.on('connection', (socket) => {
    sockets.push(socket);
    socket.once('message', (data) => {
      subscriptions.push(JSON.parse(data.toString()) as Record<string, unknown>);
      socket.send('invalid JSON');
      socket.send(
        JSON.stringify({
          MessageType: 'PositionReport',
          MetaData: { MMSI: '276999999', ShipName: 'WS TEST', time_utc: new Date().toISOString() },
          Message: { PositionReport: { Latitude: 59.7, Longitude: 25, Sog: 5, Cog: 180 } },
        }),
      );
    });
  });
  const savedKey = config.AISSTREAM_KEY;
  config.AISSTREAM_KEY = 'unit-test-private-key';
  config.MOCK_MODE = false;
  const service = new AisService(() => new WebSocket(`ws://127.0.0.1:${a.port}`));
  try {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await service.start();
    await eventually(async () => subscriptions.length === 1);
    await delay(40);
    await service.flush();
    expect(await db.aisVessel.findUnique({ where: { mmsi: '276999999' } })).toBeTruthy();
    expect(subscriptions[0]!.BoundingBoxes).toEqual([
      [
        [-90, -180],
        [90, 180],
      ],
    ]);
    expect(subscriptions[0]!.FilterMessageTypes).toContain('PositionReport');
    expect(
      (await db.dataSourceState.findUniqueOrThrow({ where: { id: 'aisstream' } })).available,
    ).toBe(true);
    sockets[0]!.close();
    await eventually(async () => subscriptions.length === 2);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await vi.advanceTimersByTimeAsync(25000);
    await delay(25);
    vi.useRealTimers();
    sockets.at(-1)!.send(JSON.stringify({ Error: 'Rejected test subscription' }));
    await eventually(
      async () =>
        !(await db.dataSourceState.findUniqueOrThrow({ where: { id: 'aisstream' } })).available,
    );
  } finally {
    vi.useRealTimers();
    service.stop();
    for (const socket of sockets) socket.terminate();
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await delay(50);
    config.AISSTREAM_KEY = savedKey;
    config.MOCK_MODE = true;
  }
});
it('does not open AIS connections without a key or in mock mode', async () => {
  const factory = vi.fn<() => WebSocket>(),
    service = new AisService(factory),
    savedKey = config.AISSTREAM_KEY;
  try {
    config.MOCK_MODE = true;
    await service.start();
    config.MOCK_MODE = false;
    config.AISSTREAM_KEY = '';
    await service.start();
    expect(factory).not.toHaveBeenCalled();
    expect(
      (await db.dataSourceState.findUniqueOrThrow({ where: { id: 'aisstream' } })).lastError,
    ).toBe('KEY_NOT_CONFIGURED');
  } finally {
    service.stop();
    config.AISSTREAM_KEY = savedKey;
    config.MOCK_MODE = true;
  }
});
