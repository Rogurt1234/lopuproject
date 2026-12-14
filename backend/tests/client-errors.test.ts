import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { z } from 'zod';
import { beforeAll, beforeEach, afterAll, afterEach, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { tokenHash } from '../src/services/account-security.js';
import { collectClientError, sanitizeClientError } from '../src/services/client-errors.js';
import { additionalAccountData } from '../src/services/account-export.js';
import {
  clientErrorInputSchema,
  clientErrorAcceptedSchema,
  clientErrorPageSchema,
} from '../src/api/client-error-types.js';
import fixture from '../tests/mocks/data/v36-client-errors.json' with { type: 'json' };
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
let app = createApp();
const viewerRequest = authenticatedRequests();

const original = {
  enabled: config.CLIENT_ERRORS_ENABLED,
  days: config.CLIENT_ERROR_RETENTION_DAYS,
  max: config.CLIENT_ERROR_MAX_RECORDS,
};
const key = 'client-error-' + randomUUID(),
  version = randomBytes(8).toString('hex'),
  origin = new URL(config.PUBLIC_APP_URL).origin;
const body = { ...fixture.operations['POST /client-errors'].request.body, version };
const tokens = {
  owned: randomBytes(32).toString('hex'),
  foreign: randomBytes(32).toString('hex'),
  unpaired: randomBytes(32).toString('hex'),
};
let owner = '',
  other = '',
  cookie = '',
  otherCookie = '',
  device = '',
  foreignDevice = '',
  unpaired = '',
  anonymousId = '';
const send = (patch: object = {}, session = otherCookie) =>
  request(app)
    .post('/api/v1/client-errors')
    .set('Origin', origin)
    .set('Cookie', session)
    .send({ ...body, ...patch });
const read = (query: Record<string, string | number> = {}, session = cookie) =>
  request(app)
    .get('/api/v1/admin/client-errors')
    .query({ version, ...query })
    .set('Cookie', session);
beforeAll(async () => {
  await seed();
  const password = 'Cedar-Crash-93!',
    passwordHash = await bcrypt.hash(password, 4);
  for (const name of ['owner', 'other']) {
    const user = await db.user.create({
      data: {
        email: `${key}-${name}@hommik.test`,
        displayName: name,
        passwordHash,
        emailVerified: true,
        role: name === 'owner' ? 'admin' : 'user',
      },
    });
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    const session = z.array(z.string()).parse(response.headers['set-cookie'])[0]!.split(';')[0]!;
    if (name === 'owner') {
      owner = user.id;
      cookie = session;
    } else {
      other = user.id;
      otherCookie = session;
    }
  }
  for (const name of ['owned', 'foreign', 'unpaired'] as const) {
    const row = await db.device.create({
      data: {
        serialHash: key + '-' + name,
        serialSuffix: 'TEST',
        tokenHash: tokenHash(tokens[name]),
        ownerId: name === 'unpaired' ? null : name === 'owned' ? owner : other,
        generation: name === 'unpaired' ? 0 : 1,
        settings: {},
      },
    });
    if (name === 'owned') device = row.id;
    else if (name === 'foreign') foreignDevice = row.id;
    else unpaired = row.id;
  }
});
beforeEach(() => {
  app = createApp();
  config.CLIENT_ERRORS_ENABLED = true;
  config.CLIENT_ERROR_RETENTION_DAYS = original.days;
  config.CLIENT_ERROR_MAX_RECORDS = original.max;
});
afterEach(() => {
  config.CLIENT_ERRORS_ENABLED = original.enabled;
  config.CLIENT_ERROR_RETENTION_DAYS = original.days;
  config.CLIENT_ERROR_MAX_RECORDS = original.max;
});
afterAll(async () => {
  await db.clientError.deleteMany({ where: { version } });
  await db.device.deleteMany({ where: { id: { in: [device, foreignDevice, unpaired] } } });
  await db.user.deleteMany({ where: { id: { in: [owner, other] } } });
  await db.$disconnect();
});
it('requires login and accepts sanitized user reports without secret text, URLs or filenames', async () => {
  await send({}, '').expect(401);
  const response = await send().expect(202),
    accepted = clientErrorAcceptedSchema.parse(response.body);
  anonymousId = accepted.reportId;
  const row = await db.clientError.findUniqueOrThrow({ where: { id: accepted.reportId } });
  expect(row).toMatchObject({
    routeTemplate: '/turud/:symbol',
    version,
    kind: 'render',
    errorName: 'TypeError',
    userId: other,
    deviceId: null,
    frames: [{ assetHash: 'Ab12Cd34', line: 48, column: 12 }],
    origin: 'real',
  });
  const text = JSON.stringify(row);
  for (const privateText of [
    'EXAMPLE_ONLY',
    'AAPL',
    'Synthetic message',
    'Synthetic stack',
    'https://',
    'index-',
  ])
    expect(text).not.toContain(privateText);
  expect(response.headers['cache-control']).toBe('private, no-store');
});
it.each([
  ['/seaded?token=private#billing', '/seaded'],
  ['https://private.example/login?email=a@b.test', '/login'],
  ['/riik/person@example.test', '/riik/:iso2'],
  ['/admin/users/person@example.test', '/admin/:section'],
  ['/private/person@example.test', '/other'],
  ['/%E0%A4%A', '/other'],
])('reduces %s to a safe route template', (route, expected) => {
  const safe = sanitizeClientError(
    clientErrorInputSchema.parse({
      ...body,
      route,
      errorName: 'PrivatePersonName',
      frames: [{ file: 'C:\\Users\\private\\App.tsx', line: 1, column: 0 }],
    }),
  );
  expect(safe).toMatchObject({ routeTemplate: expected, errorName: 'UnknownError', frames: [] });
});
it('uses only current cookie ownership for device attribution', async () => {
  const result = clientErrorAcceptedSchema.parse(
    (await send({ deviceId: device }, cookie).expect(202)).body,
  );
  expect(await db.clientError.findUnique({ where: { id: result.reportId } })).toMatchObject({
    userId: owner,
    deviceId: device,
    deviceGeneration: 1,
  });
  await send({ deviceId: foreignDevice }, cookie).expect(404);
  await send({ deviceId: device }, '').expect(401);
});
it('returns the typed canonical acknowledgement without echoing submitted private text', async () => {
  const result = await send().set('Accept', CANONICAL_JSON).expect(202);
  expect(result.headers['content-type']).toContain(CANONICAL_JSON);
  clientErrorAcceptedSchema.parse(result.body.data);
  expect(result.body).toMatchObject({
    locale: 'et',
    source: { id: 'hommik:client-errors', type: 'derived' },
  });
  expect(JSON.stringify(result.body)).not.toContain('EXAMPLE_ONLY');
});
it('requires a captured generation and rejects foreign device claims', async () => {
  const report = (patch: object = {}, generation?: number, token = tokens.owned) => {
    const call = send(patch).set('Authorization', 'Bearer ' + token);
    return generation === undefined ? call : call.set('X-Hommik-Generation', String(generation));
  };
  await report().expect(400);
  await report({}, 0).expect(409);
  await report({ deviceId: foreignDevice }, 1).expect(403);
  const accepted = clientErrorAcceptedSchema.parse((await report({}, 1).expect(202)).body);
  expect(await db.clientError.findUnique({ where: { id: accepted.reportId } })).toMatchObject({
    userId: owner,
    deviceId: device,
    deviceGeneration: 1,
  });
  const early = clientErrorAcceptedSchema.parse(
    (await report({}, 0, tokens.unpaired).expect(202)).body,
  );
  expect(await db.clientError.findUnique({ where: { id: early.reportId } })).toMatchObject({
    userId: null,
    deviceId: unpaired,
    deviceGeneration: 0,
  });
  await send()
    .set('Authorization', 'Bearer ' + tokens.unpaired)
    .set('X-Hommik-Generation', '')
    .expect(400);
  await send()
    .set('Authorization', 'Bearer ' + tokens.unpaired)
    .set('X-Hommik-Generation', '-0')
    .expect(400);
});
it('rechecks generation and credentials inside the insertion transaction', async () => {
  const req = {
    device: { id: device, ownerId: owner, generation: 1 },
    headers: { 'x-hommik-generation': '1' },
    get: (name: string) =>
      name.toLowerCase() === 'authorization'
        ? 'Bearer ' + tokens.owned
        : name.toLowerCase() === 'x-hommik-generation'
          ? '1'
          : undefined,
  } as unknown as Request;
  const before = await db.clientError.count({ where: { version } });
  await db.device.update({ where: { id: device }, data: { generation: 2 } });
  try {
    await expect(collectClientError(req, clientErrorInputSchema.parse(body))).rejects.toMatchObject(
      { code: 'OWNERSHIP_CHANGED' },
    );
  } finally {
    await db.device.update({ where: { id: device }, data: { generation: 1 } });
  }
  await db.device.update({ where: { id: device }, data: { tokenHash: tokenHash('e'.repeat(64)) } });
  try {
    await expect(collectClientError(req, clientErrorInputSchema.parse(body))).rejects.toMatchObject(
      { code: 'OWNERSHIP_CHANGED' },
    );
  } finally {
    await db.device.update({ where: { id: device }, data: { tokenHash: tokenHash(tokens.owned) } });
  }
  expect(await db.clientError.count({ where: { version } })).toBe(before);
});
it('does not accept an attributed user after its session was revoked', async () => {
  const req = {
    user: { id: owner },
    sessionId: 'revoked-' + key,
    headers: {},
  } as unknown as Request;
  await expect(collectClientError(req, clientErrorInputSchema.parse(body))).rejects.toMatchObject({
    code: 'AUTH_REQUIRED',
  });
});
it('restricts admin visibility and paginates with actor/filter-bound cursors', async () => {
  await read({}, '').expect(401);
  await read({}, otherCookie).expect(403);
  const first = clientErrorPageSchema.parse((await read({ limit: 1 }).expect(200)).body);
  expect(first.nextCursor).not.toBeNull();
  const second = clientErrorPageSchema.parse(
    (await read({ limit: 2, cursor: first.nextCursor! }).expect(200)).body,
  );
  expect(second.items.every((row) => row.id !== first.items[0]!.id)).toBe(true);
  await read({ limit: 1, cursor: first.nextCursor!, kind: 'unknown' }).expect(400);
  await db.user.update({ where: { id: other }, data: { role: 'admin' } });
  try {
    await read({ limit: 1, cursor: first.nextCursor! }, otherCookie).expect(400);
  } finally {
    await db.user.update({ where: { id: other }, data: { role: 'user' } });
  }
});
it('does not use fixture reports in real mode, even in a test process', async () => {
  const real = await db.clientError.findFirstOrThrow({ where: { origin: 'real' } });
  await db.clientError.create({
    data: { ...real, id: 'client-error-origin-fixture', origin: 'fixture', frames: [] },
  });
  const page = clientErrorPageSchema.parse((await read().expect(200)).body);
  const fixtures = await db.clientError.findMany({
    where: { origin: 'fixture' },
    select: { id: true },
  });
  expect(fixtures.length).toBeGreaterThan(0);
  expect(page.items.length).toBeGreaterThan(0);
  expect(page.items.some((row) => fixtures.some(({ id }) => id === row.id))).toBe(false);
  expect(page.source.type).toBe('derived');
});
it('keeps retention on the real clock and removes expired records during intake', async () => {
  const id = 'expired-' + key;
  await db.clientError.create({
    data: {
      id,
      version,
      origin: 'real',
      routeTemplate: '/',
      kind: 'unknown',
      errorName: 'UnknownError',
      frames: [],
      userId: owner,
      createdAt: new Date(Date.now() - 31 * 86400000),
    },
  });
  const page = clientErrorPageSchema.parse(
    (await read({ from: new Date(Date.now() - 40 * 86400000).toISOString() }).expect(200)).body,
  );
  expect(page.items.some((row) => row.id === id)).toBe(false);
  await send({}, cookie).expect(202);
  expect(await db.clientError.findUnique({ where: { id } })).toBeNull();
});
it('enforces its bounded report store without evicting newer unrelated records', async () => {
  const others = await db.clientError.findMany({
    where: { origin: 'real', version: { not: version } },
    select: { id: true },
  });
  const count = await db.clientError.count({ where: { origin: 'real' } }),
    prefix = 'budget-' + key;
  config.CLIENT_ERROR_MAX_RECORDS = count + 100;
  await db.clientError.createMany({
    data: Array.from({ length: 100 }, (_, i) => ({
      id: prefix + '-' + i,
      userId: owner,
      version,
      origin: 'real',
      routeTemplate: '/',
      kind: 'unknown',
      errorName: 'UnknownError',
      frames: [],
      createdAt: new Date(Date.now() - 13 * 86400000),
    })),
  });
  try {
    await send({}, cookie).expect(202);
    expect(await db.clientError.count({ where: { id: { startsWith: prefix } } })).toBe(99);
    expect(await db.clientError.count({ where: { origin: 'real' } })).toBe(
      config.CLIENT_ERROR_MAX_RECORDS,
    );
    expect(await db.clientError.count({ where: { id: { in: others.map((row) => row.id) } } })).toBe(
      others.length,
    );
  } finally {
    await db.clientError.deleteMany({ where: { id: { startsWith: prefix } } });
  }
});
it('rate-limits authenticated crash loops before the body reaches storage', async () => {
  const count = await db.clientError.count({ where: { version } });
  for (let i = 0; i < 10; i++) await send().expect(202);
  const limited = await send().expect(429);
  expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  expect(await db.clientError.count({ where: { version } })).toBe(count + 10);
});
it('publishes the disabling reason and preserves admin access when intake is off', async () => {
  config.CLIENT_ERRORS_ENABLED = false;
  const result = await send().expect(503);
  expect(result.body.error.code).toBe('FEATURE_DISABLED');
  const caps = await viewerRequest(app).get('/api/v1/capabilities?pageSize=200').expect(200);
  expect(
    caps.body.items.find((row: { id: string }) => row.id === 'diagnostics.client-errors'),
  ).toMatchObject({
    available: false,
    reasons: [{ code: 'FEATURE_DISABLED', missing: ['CLIENT_ERRORS_ENABLED'] }],
  });
  await read().expect(200);
});
it('exports only owner-attributed sanitized reports and excludes another account’s reports', async () => {
  const exported = await additionalAccountData(owner),
    group = exported.records.find((row) => row.kind === 'clientErrors')!;
  expect(exported.schemaVersion).toBe(22);
  expect(exported.records).toHaveLength(61);
  const items = clientErrorPageSchema.shape.items.parse(group.items);
  expect(items.length).toBeGreaterThan(0);
  expect(items.every((row) => row.userId === owner && row.id !== anonymousId)).toBe(true);
  expect(JSON.stringify(group)).not.toContain('EXAMPLE_ONLY');
});
it('cascades attributed reports on account deletion', async () => {
  const temporary = await db.user.create({
    data: {
      email: `delete-${key}@hommik.test`,
      displayName: 'Delete',
      passwordHash: 'unused-test-hash',
    },
  });
  const row = await db.clientError.create({
    data: {
      userId: temporary.id,
      version,
      origin: 'fixture',
      routeTemplate: '/',
      kind: 'unknown',
      errorName: 'UnknownError',
      frames: [],
    },
  });
  await db.user.delete({ where: { id: temporary.id } });
  expect(await db.clientError.findUnique({ where: { id: row.id } })).toBeNull();
});
it('clears a deleted display pointer while retaining the safe captured generation', async () => {
  const temporary = await db.device.create({
    data: {
      serialHash: 'delete-' + key,
      serialSuffix: 'TEST',
      tokenHash: tokenHash(randomBytes(32).toString('hex')),
      settings: {},
    },
  });
  const row = await db.clientError.create({
    data: {
      userId: owner,
      deviceId: temporary.id,
      deviceGeneration: 0,
      version,
      origin: 'fixture',
      routeTemplate: '/seo',
      kind: 'unknown',
      errorName: 'UnknownError',
      frames: [],
    },
  });
  await db.device.delete({ where: { id: temporary.id } });
  expect(await db.clientError.findUnique({ where: { id: row.id } })).toMatchObject({
    deviceId: null,
    deviceGeneration: 0,
    userId: owner,
  });
});
