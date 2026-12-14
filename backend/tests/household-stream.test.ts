import { beforeAll, afterAll, it, expect } from 'vitest';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { publishStream, closeStreams } from '../src/services/stream.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { INSTRUMENTS } from '../src/db/symbols.js';
const viewer = authenticatedRequests();
const users = [randomUUID(), randomUUID()],
  tokens = [randomBytes(32).toString('hex'), randomBytes(32).toString('hex')];
let server: Server,
  base = '';
const metadata = () => ({ updatedAt: new Date().toISOString(), stale: false }),
  payload = () => ({
    householdId: 'stream-private-family',
    resource: 'note' as const,
    id: 'stream-private-note',
    reset: false,
    ...metadata(),
  }),
  tick = () => ({
    symbol: 'MSFT',
    price: 1,
    currency: 'USD',
    time: new Date().toISOString(),
    live: false,
    provider: 'isolated-test',
    ...metadata(),
  });
beforeAll(async () => {
  await db.instrument.createMany({
    data: INSTRUMENTS.filter(({ symbol }) => symbol === 'MSFT'),
    skipDuplicates: true,
  });
  for (let i = 0; i < users.length; i++) {
    await db.user.create({
      data: {
        id: users[i]!,
        email: 'household-stream-' + i + '-' + users[i] + '@hommik.test',
        displayName: 'Test',
        passwordHash: 'not-used-for-authentication',
      },
    });
    await db.session.create({
      data: {
        id: createHmac('sha256', config.SESSION_SECRET).update(tokens[i]!).digest('hex'),
        userId: users[i]!,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
  }
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  base = 'http://127.0.0.1:' + address.port;
});
afterAll(async () => {
  closeStreams();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.streamMessage.deleteMany({ where: { recipientUserId: { in: users } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
async function replay(cursor: number, untilId: number, token?: string) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(base + '/api/v1/stream?symbols=MSFT', {
      signal: controller.signal,
      headers: {
        'Last-Event-ID': String(cursor),
        Cookie: token ? 'hommik_session=' + token : viewer.cookie(),
      },
    });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    let text = '';
    try {
      while (!text.includes('id: ' + untilId + '\n')) {
        const part = await reader.read();
        if (part.done) throw new Error('Stream ended before checkpoint');
        text += new TextDecoder().decode(part.value);
      }
      return text;
    } finally {
      await reader.cancel();
    }
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
it('keeps household and calendar replay private to their explicit recipients', async () => {
  const before = await publishStream('price.tick', tick(), 'MSFT', 'real'),
    shared = await publishStream('household.updated', payload(), undefined, 'real', users[0]);
  await publishStream(
    'calendar.updated',
    { connectionId: 'private-calendar', ...metadata() },
    undefined,
    'real',
    users[0],
  );
  const marker = await publishStream('price.tick', tick(), 'MSFT', 'real');
  const owner = await replay(before.id, marker.id, tokens[0]);
  expect(owner).toContain('stream-private-note');
  expect(owner).toContain('private-calendar');
  for (const token of [tokens[1], undefined]) {
    const other = await replay(before.id, marker.id, token);
    expect(other).not.toContain('stream-private-note');
    expect(other).not.toContain('private-calendar');
  }
  const resumed = await replay(shared.id, marker.id, tokens[0]);
  expect(resumed).not.toContain('stream-private-note');
  expect(resumed).toContain('private-calendar');
});
it('refuses publishing private family messages without recipients or device scope', async () => {
  await expect(publishStream('household.updated', payload())).rejects.toThrow('recipient');
  await expect(
    publishStream('calendar.updated', { connectionId: 'private', ...metadata() }),
  ).rejects.toThrow('recipient');
  await expect(publishStream('device.household.updated', payload())).rejects.toThrow(
    'scoped device',
  );
});
