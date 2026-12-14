import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { z } from 'zod';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { activityPageSchema, activityQuerySchema } from '../src/api/activity-types.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';
import fixture from '../tests/mocks/data/v32-activity.json' with { type: 'json' };

const app = createApp(),
  originalMock = config.MOCK_MODE;
const key = 'activity-' + randomUUID(),
  at = new Date(Date.now() - 3600000);
const ids = { owner: '', stranger: '', device: '', household: '', integration: '', calendar: '' };
let cookie = '',
  strangerCookie = '';
const read = (query: Record<string, string | number> = {}) =>
  request(app).get('/api/v1/me/activity').query(query).set('Cookie', cookie);
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  const password = 'Activity-Cedar-93!',
    passwordHash = await bcrypt.hash(password, 4);
  for (const role of ['owner', 'stranger'] as const) {
    const user = await db.user.create({
      data: {
        email: `${key}-${role}@hommik.test`,
        displayName: role,
        emailVerified: true,
        passwordHash,
      },
    });
    ids[role] = user.id;
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    const value = z
      .array(z.string())
      .min(1)
      .parse(response.headers['set-cookie'])[0]!
      .split(';')[0]!;
    if (role === 'owner') cookie = value;
    else strangerCookie = value;
  }
  ids.household = (
    await db.household.create({
      data: { name: key, ownerId: ids.owner, members: { create: { userId: ids.owner } } },
    })
  ).id;
  ids.device = (
    await db.device.create({
      data: {
        serialHash: key,
        serialSuffix: '1234',
        tokenHash: key,
        ownerId: ids.owner,
        generation: 2,
        settings: {},
      },
    })
  ).id;
  ids.integration = (
    await db.homeIntegration.create({
      data: {
        userId: ids.owner,
        key,
        kind: 'ha',
        name: key,
        transport: 'server',
        url: 'https://example.test',
        secret: 'private-secret',
        config: {},
      },
    })
  ).id;
  const rule = await db.automationRule.create({
    data: {
      userId: ids.owner,
      integrationId: ids.integration,
      entityId: 'switch.laundry',
      name: key,
      kind: 'cheapest',
      params: {},
    },
  });
  await db.automationAction.create({
    data: {
      ruleId: rule.id,
      key,
      on: true,
      plannedAt: at,
      expiresAt: at,
      status: 'succeeded',
      finishedAt: at,
    },
  });
  for (const auto of [false, true])
    await db.homeAction.create({
      data: {
        userId: ids.owner,
        integrationId: ids.integration,
        kind: 'switch',
        status: 'succeeded',
        requestKey: ids.owner + ':' + (auto ? 'automation:' : 'control:') + key,
        requestHash: key + String(auto),
        request: 'secret-payload',
        result: { private: 'hidden-result' },
        error: 'hidden-error',
        expiresAt: at,
        createdAt: at,
        finishedAt: at,
      },
    });
  await db.notification.createMany({
    data: Array.from({ length: 25 }, (_, index) => ({
      id: `${key}-notification-${String(index).padStart(2, '0')}`,
      userId: ids.owner,
      title: 'Price alert',
      body: 'private-body-not-in-summary',
      deliveryDate: key + index,
      data: { token: 'hidden-notification-data' },
      createdAt: at,
    })),
  });
  await db.notification.create({
    data: {
      userId: ids.stranger,
      title: 'STRANGER_ONLY',
      body: 'STRANGER_ONLY',
      deliveryDate: key,
      createdAt: at,
    },
  });
  await db.parcelBookmark.create({
    data: {
      userId: ids.owner,
      carrier: 'omniva',
      label: key,
      codeHash: key,
      secret: 'hidden-tracking-code',
      createdAt: at,
    },
  });
  await db.householdInvite.create({
    data: {
      householdId: ids.household,
      inviterId: ids.owner,
      email: 'hidden-invite@hommik.test',
      tokenHash: key,
      deliverySecret: 'hidden-invite-token',
      expiresAt: new Date(),
      acceptedAt: at,
    },
  });
  for (const generation of [1, 2])
    await db.deviceAction.create({
      data: {
        deviceId: ids.device,
        generation,
        type: 'update',
        createdAt: at,
        expiresAt: new Date(),
        status: 'succeeded',
        error: generation === 1 ? 'OLD_GENERATION' : 'hidden-device-error',
      },
    });
  ids.calendar = (
    await db.calendarConnection.create({
      data: {
        userId: ids.owner,
        kind: 'ics',
        name: key,
        color: '#112233',
        sourceHost: 'example.test',
        secret: 'hidden-calendar-secret',
      },
    })
  ).id;
  for (let index = 0; index < 3; index++)
    await db.calendarMutation.create({
      data: {
        connectionId: ids.calendar,
        requestId: randomUUID(),
        inputHash: key,
        ...(index < 2 ? { result: { private: 'hidden-calendar-description' } } : {}),
        createdAt: at,
      },
    });
}, 60000);
afterEach(() => {
  vi.restoreAllMocks();
  config.MOCK_MODE = true;
});
afterAll(async () => {
  config.MOCK_MODE = originalMock;
  if (ids.device) await db.device.deleteMany({ where: { id: ids.device } });
  await db.user.deleteMany({ where: { id: { in: [ids.owner, ids.stranger] } } });
  await db.$disconnect();
});
it('validates exact native/canonical/empty examples and rejects invalid query inputs', () => {
  expect(fixture.response.items[0]!.title.et).toBe('Automaatika käivitus lõppes');
  expect(fixture.response.items[1]!.title.en).toBe('New notification');
  expect(activityPageSchema.parse(fixture.response).items).toHaveLength(7);
  expect(activityPageSchema.parse(fixture.emptyResponse).items).toEqual([]);
  const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/me/activity')!;
  canonicalModel(endpoint).schema.parse(fixture.canonicalResponse);
  for (const query of [
    { type: 'payment' },
    { limit: 0 },
    { limit: 101 },
    { extra: 'x' },
    { from: '2026-03-30' },
    { from: '2026-03-30T12:00:00Z', to: '2026-03-29T12:00:00Z' },
  ])
    expect(activityQuerySchema.safeParse(query).success).toBe(false);
});
it('requires a session and returns only recorded authorized events without secret fields', async () => {
  await request(app).get('/api/v1/me/activity').expect(401);
  const response = await read({ limit: 100 }).expect(200),
    body = activityPageSchema.parse(response.body);
  expect(body.items).toHaveLength(32);
  expect(new Set(body.items.map((row) => row.type)).size).toBe(7);
  expect(body.items.filter((row) => row.type === 'home')).toHaveLength(1);
  expect(body.items.filter((row) => row.type === 'calendar')).toHaveLength(2);
  expect(body.items.filter((row) => row.type === 'device')).toHaveLength(1);
  expect(body.items.find((row) => row.type === 'automation')!.title.et).toBe(
    'Automaatika käivitus lõppes',
  );
  expect(body.items.find((row) => row.type === 'notification')!.title.en).toBe('New notification');
  for (const secret of [
    'hidden-',
    'secret-payload',
    'private-body',
    'private-secret',
    'STRANGER_ONLY',
    'OLD_GENERATION',
  ])
    expect(JSON.stringify(body)).not.toContain(secret);
  expect(body.coverage.payments.available).toBe(false);
  expect(body.coverage.parcelMovements.available).toBe(false);
  expect(response.headers['cache-control']).toBe('private, no-store');
  expect(body.items.find((row) => row.type === 'device')!.event).toBe('device.action');
});
it('paginates tied times across all source prefixes and composite calendar ids without loss or repeats', async () => {
  const expected = activityPageSchema.parse((await read({ limit: 100 }).expect(200)).body).items;
  const collected: string[] = [];
  let cursor: string | null = null,
    snapshot = '';
  do {
    const body = activityPageSchema.parse(
      (await read({ limit: 3, ...(cursor ? { cursor } : {}) }).expect(200)).body,
    );
    if (snapshot) expect(body.snapshotAt).toBe(snapshot);
    else snapshot = body.snapshotAt;
    collected.push(...body.items.map((row) => row.id));
    cursor = body.nextCursor;
    expect(collected.length).toBeLessThan(50);
  } while (cursor);
  expect(collected).toEqual(expected.map((row) => row.id));
  expect(new Set(collected).size).toBe(collected.length);
});
it('binds cursors to caller/filter', async () => {
  const cursor = activityPageSchema.parse((await read({ limit: 2 }).expect(200)).body).nextCursor!;
  await request(app)
    .get('/api/v1/me/activity')
    .query({ cursor })
    .set('Cookie', strangerCookie)
    .expect(400);
  await read({ cursor, type: 'notification' }).expect(400);
  await read({ cursor: cursor.slice(0, -3) + 'abc' })
    .expect(400);
  await read({ cursor, limit: 5 }).expect(200);
});
it('invalidates a continuation after a device generation change and hides old commands', async () => {
  const cursor = activityPageSchema.parse((await read({ limit: 2 }).expect(200)).body).nextCursor!;
  await db.device.update({ where: { id: ids.device }, data: { generation: 3 } });
  try {
    await read({ cursor }).expect(400);
    expect(
      activityPageSchema.parse((await read({ type: 'device' }).expect(200)).body).items,
    ).toEqual([]);
  } finally {
    await db.device.update({ where: { id: ids.device }, data: { generation: 2 } });
  }
});
it('rejects a response if device access changes during the read', async () => {
  const devices = await db.device.findMany({ where: { ownerId: ids.owner } });
  vi.spyOn(db.device, 'findMany').mockResolvedValueOnce(devices).mockResolvedValueOnce([]);
  await read().expect(400);
});
it('expires continuations on the real clock', async () => {
  const cursor = activityPageSchema.parse((await read({ limit: 2 }).expect(200)).body).nextCursor!;
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 601000);
  await read({ cursor }).expect(400);
});
it('invalidates on membership removal and withholds accepted household invitations', async () => {
  const cursor = activityPageSchema.parse((await read({ limit: 2 }).expect(200)).body).nextCursor!;
  const member = await db.householdMember.findUniqueOrThrow({
    where: {
      householdId_userId: {
        householdId: ids.household,
        userId: ids.owner,
      },
    },
  });
  await db.householdMember.delete({
    where: { householdId_userId: { householdId: ids.household, userId: ids.owner } },
  });
  try {
    await read({ cursor }).expect(400);
    expect(
      activityPageSchema.parse((await read({ type: 'invitation' }).expect(200)).body).items,
    ).toEqual([]);
  } finally {
    await db.householdMember.create({ data: member });
  }
});
it('filters by exact instants and type', async () => {
  const exact = activityPageSchema.parse(
    (
      await read({
        type: 'notification',
        from: at.toISOString(),
        to: at.toISOString(),
        limit: 100,
      }).expect(200)
    ).body,
  );
  expect(exact.items).toHaveLength(25);
  expect(
    activityPageSchema.parse(
      (await read({ from: new Date(+at + 1).toISOString() }).expect(200)).body,
    ).items,
  ).toEqual([]);
});
it('returns canonical activity with six-language labels in all interface locales', async () => {
  const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/me/activity')!;
  for (const lang of ['et', 'en']) {
    const response = await read({ lang }).set('Accept', CANONICAL_JSON).expect(200);
    const body = canonicalModel(endpoint).schema.parse(response.body);
    expect(body.locale).toBe(lang);
  }
});
it('excludes fixture-origin domains in real mode without loading fixture fallbacks', async () => {
  await db.parcelBookmark.updateMany({ where: { userId: ids.owner }, data: { origin: 'fixture' } });
  config.MOCK_MODE = false;
  try {
    const body = activityPageSchema.parse((await read({ type: 'parcel' }).expect(200)).body);
    expect(body.items).toEqual([]);
    expect(body.source.type).toBe('derived');
  } finally {
    await db.parcelBookmark.updateMany({ where: { userId: ids.owner }, data: { origin: 'real' } });
  }
});
