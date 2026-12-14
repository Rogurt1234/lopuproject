import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { z } from 'zod';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createCatalogueQueries,
  assertCataloguePolicies,
} from '../src/api/conventions/catalogues.js';
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { endpoints, type Endpoint } from '../src/api/schemas.js';
import { requestContext } from '../src/lib/request-context.js';
import { requestLocale } from '../src/middleware/request-locale.js';
import { AppError, errorHandler } from '../src/lib/errors.js';

afterEach(() => vi.restoreAllMocks());
function fixture() {
  const state = {
    rows: Array.from({ length: 123 }, (_, id) => ({ id: String(id), name: 'City ' + id })),
    requireUser: false,
    calls: 0,
  };
  const row = z.object({ id: z.string(), name: z.string() }).strict();
  const definitions: Endpoint[] = ['/cities', '/news/sources'].map((path) => ({
    method: 'get',
    path,
    query: z
      .object({ language: z.enum(['et', 'en']).optional(), filter: z.string().optional() })
      .strict(),
    response: z.object({ [path === '/cities' ? 'cities' : 'sources']: z.array(row) }).strict(),
  }));
  const app = express();
  app.use(
    cookieParser(),
    (req, _res, next) => {
      if (req.get('x-test-user')) {
        req.user = {
          id: req.get('x-test-user')!,
          email: 'demo@example.invalid',
          displayName: 'Demo',
        };
        req.sessionId = req.get('x-test-session') ?? 'secret-session';
        req.role = req.get('x-test-role') ?? 'user';
      }
      if (req.get('x-test-device'))
        req.device = {
          id: req.get('x-test-device')!,
          generation: Number(req.get('x-test-generation') ?? 1),
          ownerId: req.get('x-test-owner') ?? null,
        };
      requestContext.run(
        {
          requestId: 'test',
          calendar: {
            timezone: 'Europe/Tallinn',
            ...(req.get('x-test-business-time')
              ? { now: Date.parse(req.get('x-test-business-time')!) }
              : {}),
          },
        },
        next,
      );
    },
    requestLocale(endpoints),
    createCatalogueQueries(definitions),
    createContractMiddleware(definitions),
    (req, _res, next) => {
      if (state.requireUser && !req.user)
        return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required.'));
      next();
    },
  );
  for (const endpoint of definitions)
    app.get(endpoint.path, (_req, res) => {
      state.calls++;
      res.json({ [endpoint.path === '/cities' ? 'cities' : 'sources']: state.rows });
    });
  app.use(errorHandler);
  const page = (
    query: Record<string, string | number | undefined> = {},
    headers: Record<string, string> = {},
    path = '/cities',
  ) =>
    request(app)
      .get(path)
      .query(query)
      .set({ Accept: CANONICAL_JSON, ...headers });
  return { app, state, page };
}
it('pages every item without a hidden candidate cap and allows changing page size', async () => {
  const { page } = fixture();
  const first = await page({ pageSize: 2 });
  expect(first.status).toBe(200);
  expect(first.body.data.items.map((row: { id: string }) => row.id)).toEqual(['0', '1']);
  expect(first.body.data).not.toHaveProperty('cities');
  const second = await page({ cursor: first.body.data.nextCursor, pageSize: 121 });
  expect(second.status).toBe(200);
  expect(second.body.data.items).toHaveLength(121);
  expect(second.body.data.items.at(-1).id).toBe('122');
  expect(second.body.data.nextCursor).toBeNull();
});
it('returns empty terminal pages and defaults to fifty rows', async () => {
  const { page, state } = fixture();
  expect((await page()).body.data.items).toHaveLength(50);
  state.rows = [];
  expect((await page()).body.data).toEqual({ items: [], nextCursor: null });
});
it('retains the original representation and its input validation', async () => {
  const { app } = fixture();
  expect((await request(app).get('/cities')).body.cities).toHaveLength(123);
  expect((await request(app).get('/cities?pageSize=2')).status).toBe(400);
  expect((await request(app).get('/cities?cursor=abc')).status).toBe(400);
});
for (const query of [
  { pageSize: 0 },
  { pageSize: 201 },
  { pageSize: 1.5 },
  { pageSize: 'no' },
  { cursor: '' },
  { cursor: 'x'.repeat(513) },
  { unknown: 'x' },
])
  it('validates canonical pagination input ' + JSON.stringify(query).slice(0, 70), async () => {
    expect((await fixture().page(query)).status).toBe(400);
  });
it('rejects malformed or tampered tokens with a documented400', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2 }),
    cursor = first.body.data.nextCursor as string;
  for (const value of ['abc', 'cv1.bad.bad', cursor.slice(0, -4) + 'xxxx']) {
    const response = await page({ cursor: value });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CURSOR');
    expect(response.headers['content-type']).toContain(CANONICAL_JSON);
  }
});
it('expires using real time even when the request business clock is earlier', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2 }),
    now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 600001);
  const response = await page(
    { cursor: first.body.data.nextCursor },
    { 'x-test-business-time': '2000-01-01T00:00:00Z' },
  );
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('CURSOR_EXPIRED');
});
it('allows refreshed nonidentity values while invalidating reordered or changed membership', async () => {
  const { page, state } = fixture(),
    first = await page({ pageSize: 2 }),
    cursor = first.body.data.nextCursor;
  state.rows[2]!.name = 'Updated';
  expect((await page({ cursor })).body.data.items[0].name).toBe('Updated');
  state.rows.reverse();
  expect((await page({ cursor })).body.error.code).toBe('CURSOR_EXPIRED');
  state.rows.reverse();
  state.rows.push({ id: 'new', name: 'New' });
  expect((await page({ cursor })).body.error.code).toBe('CURSOR_EXPIRED');
});
for (const [initial, changed] of [
  [{ 'x-test-user': 'a' }, { 'x-test-user': 'b' }],
  [{ 'x-test-user': 'a' }, { 'x-test-user': 'a', 'x-test-session': 'new-session' }],
  [{ 'x-test-user': 'a' }, { 'x-test-user': 'a', 'x-test-role': 'admin' }],
  [{ 'x-test-device': 'd' }, { 'x-test-device': 'd', 'x-test-generation': '2' }],
  [
    { 'x-test-device': 'd', 'x-test-owner': 'a' },
    { 'x-test-device': 'd', 'x-test-owner': 'b' },
  ],
] satisfies [Record<string, string>, Record<string, string>][])
  it('binds a cursor to authentication scope ' + JSON.stringify(changed), async () => {
    const { page } = fixture(),
      first = await page({ pageSize: 2 }, initial),
      response = await page({ cursor: first.body.data.nextCursor }, changed);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CURSOR_EXPIRED');
  });
it('binds filters, effective calendar/language and the exact operation', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2, filter: 'private text' }),
    cursor = first.body.data.nextCursor;
  for (const query of [
    { cursor, filter: 'other' },
    { cursor, filter: 'private text', tz: 'UTC' },
    { cursor, filter: 'private text', language: 'en' },
  ])
    expect((await page(query)).body.error.code).toBe('CURSOR_EXPIRED');
  expect(
    (await page({ cursor, filter: 'private text' }, {}, '/news/sources')).body.error.code,
  ).toBe('CURSOR_EXPIRED');
  const decoded = Buffer.from(cursor.split('.')[1], 'base64url').toString('utf8');
  expect(decoded).not.toContain('private text');
  expect(decoded).not.toContain('secret-session');
  expect((await page({ filter: 'private text', cursor })).status).toBe(200);
});
it('performs normal authentication checks before attempting cursor conversion', async () => {
  const { page, state } = fixture();
  state.requireUser = true;
  const response = await page({ cursor: 'bad' });
  expect(response.status).toBe(401);
  expect(response.body.error.code).toBe('AUTH_REQUIRED');
  expect(state.calls).toBe(0);
});
it('requires valid catalogue policies with real identity fields', () => {
  expect(assertCataloguePolicies(endpoints)).toBe(11);
  expect(() => assertCataloguePolicies([])).toThrow('Obsolete catalogue policy');
  expect(() =>
    assertCataloguePolicies([
      {
        method: 'get',
        path: '/cities',
        response: z.object({ cities: z.array(z.object({ name: z.string() })) }),
      },
    ]),
  ).toThrow('Invalid catalogue identity');
});
