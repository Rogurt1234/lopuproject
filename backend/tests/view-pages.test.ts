import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { afterEach, expect, it, vi } from 'vitest';
import { endpoints, type Endpoint } from '../src/api/schemas.js';
import { createViewQueries, assertViewPolicies } from '../src/api/conventions/views.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { compileEndpointMatcher } from '../src/api/endpoint-matcher.js';
import { errorHandler } from '../src/lib/errors.js';

afterEach(() => vi.restoreAllMocks());
function fixture() {
  const state = {
    members: Array.from({ length: 55 }, (_, index) => ({
      id: 'r' + index,
      userId: 'r' + index,
      name: 'Route ' + index,
    })),
    devices: Array.from({ length: 7 }, (_, index) => ({
      id: 'd' + index,
      userId: 'd' + index,
      name: 'Departure ' + index,
    })),
  };
  const row = z.object({ id: z.string(), userId: z.string(), name: z.string() }).strict(),
    definitions: Endpoint[] = [
      {
        method: 'get',
        path: '/devices/fixed/broadcasts',
        response: z.object({ message: z.string() }).strict(),
      },
      {
        method: 'get',
        path: '/households/:id',
        query: z.object({ q: z.string().optional() }).strict(),
        response: z
          .object({ members: z.array(row), devices: z.array(row), context: z.string() })
          .strict(),
      },
      {
        method: 'get',
        path: '/devices/:id/broadcasts',
        response: z.object({ broadcasts: z.array(row), context: z.string() }).strict(),
      },
    ];
  const app = express();
  app.set('case sensitive routing', true);
  app.use(createViewQueries(definitions), createContractMiddleware(definitions));
  app.get('/devices/fixed/broadcasts', (_req, res) => res.json({ message: 'Static route' }));
  app.get('/households/:id', (_req, res) => res.json({ ...state, context: 'preserved' }));
  app.get('/devices/:id/broadcasts', (_req, res) =>
    res.json({ broadcasts: state.members, context: 'preserved' }),
  );
  app.use(errorHandler);
  const page = (
    query: Record<string, string | number | undefined> = {},
    path = '/households/test',
  ) => request(app).get(path).query(query).set('Accept', CANONICAL_JSON);
  return { app, state, page };
}
it('pages multiple collections independently and preserves response context', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2 });
  expect(first.status, first.text).toBe(200);
  expect(first.body.data.context).toBe('preserved');
  expect(first.body.data.members.items.map((row: { id: string }) => row.id)).toEqual(['r0', 'r1']);
  expect(first.body.data.devices.items.map((row: { id: string }) => row.id)).toEqual(['d0', 'd1']);
  expect(first.body.data.members.selection).toEqual({ kind: 'current-view', size: 55 });
  const second = await page({ cursor: first.body.data.devices.nextCursor, pageSize: 3 });
  expect(second.status, second.text).toBe(200);
  expect(second.body.data.devices.items.map((row: { id: string }) => row.id)).toEqual([
    'd2',
    'd3',
    'd4',
  ]);
  expect(second.body.data.members.items.map((row: { id: string }) => row.id)).toEqual([
    'r0',
    'r1',
    'r2',
  ]);
  const last = await page({
    collection: 'devices',
    cursor: second.body.data.devices.nextCursor,
    pageSize: 200,
  });
  expect(last.status, last.text).toBe(200);
  expect(last.body.data.devices.items.map((row: { id: string }) => row.id)).toEqual(['d5', 'd6']);
  expect(last.body.data.devices.nextCursor).toBeNull();
});
it('normalizes a single dynamic-path collection and binds the actual parameter value', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2 }, '/devices/a/broadcasts');
  expect(first.status, first.text).toBe(200);
  expect(first.body.data.items).toHaveLength(2);
  expect(first.body.data).not.toHaveProperty('broadcasts');
  const cursor = first.body.data.nextCursor;
  expect(
    (await page({ cursor, pageSize: 200 }, '/devices/a/broadcasts')).body.data.items,
  ).toHaveLength(53);
  const other = await page({ cursor }, '/devices/b/broadcasts');
  expect(other.status).toBe(400);
  expect(other.body.error.code).toBe('CURSOR_EXPIRED');
});
it('rejects unknown or mismatched collection selectors without hiding source fields', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2 });
  const mismatch = await page({
    cursor: first.body.data.members.nextCursor,
    collection: 'devices',
  });
  expect(mismatch.status).toBe(400);
  expect(mismatch.body.error.code).toBe('INVALID_CURSOR');
  expect((await page({ collection: 'unknown' })).status).toBe(400);
  expect((await page({ collection: 'broadcasts' }, '/devices/a/broadcasts')).status).toBe(400);
});
it('refreshes values but expires only the continued collection when its identities change', async () => {
  const { page, state } = fixture(),
    first = await page({ pageSize: 2 }),
    cursor = first.body.data.members.nextCursor;
  state.members[2]!.name = 'Refreshed';
  state.devices.reverse();
  expect((await page({ cursor })).body.data.members.items[0].name).toBe('Refreshed');
  state.members.reverse();
  const response = await page({ cursor });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('CURSOR_EXPIRED');
});
it('binds original filters and real-clock expiry', async () => {
  const { page } = fixture(),
    first = await page({ pageSize: 2, q: 'private' }),
    cursor = first.body.data.members.nextCursor;
  expect((await page({ cursor, q: 'changed' })).body.error.code).toBe('CURSOR_EXPIRED');
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 600001);
  expect((await page({ cursor, q: 'private' })).body.error.code).toBe('CURSOR_EXPIRED');
});
it('keeps empty selections terminal and rejects tampered tokens', async () => {
  const { page, state } = fixture(),
    first = await page({ pageSize: 2 });
  expect((await page({ cursor: first.body.data.members.nextCursor + 'x' })).body.error.code).toBe(
    'INVALID_CURSOR',
  );
  state.devices = [];
  expect((await page()).body.data.devices).toEqual({
    items: [],
    nextCursor: null,
    selection: { kind: 'current-view', size: 0 },
  });
});
it('uses the complete endpoint registry before deciding whether to consume pagination input', async () => {
  const { page } = fixture();
  const exact = await page({}, '/devices/fixed/broadcasts');
  expect(exact.status, exact.text).toBe(200);
  expect(exact.body.data.message).toBe('Static route');
  expect((await page({ pageSize: 2 }, '/devices/fixed/broadcasts')).status).toBe(400);
});
it('retains the original representation and its input schema', async () => {
  const { app } = fixture(),
    legacy = await request(app).get('/households/test');
  expect(legacy.body.members).toHaveLength(55);
  expect(legacy.body.devices).toHaveLength(7);
  expect((await request(app).get('/households/test?pageSize=2')).status).toBe(400);
  expect((await request(app).get('/households/test?collection=members')).status).toBe(400);
});
it('escapes literal route punctuation and retains case-sensitive matching', () => {
  const match = compileEndpointMatcher([
    { method: 'get', path: '/map/style.json' },
    { method: 'get', path: '/owned/:id' },
  ]);
  expect(match('GET', '/map/style.json')?.path).toBe('/map/style.json');
  expect(match('GET', '/map/styleXjson')).toBeUndefined();
  expect(match('GET', '/MAP/style.json')).toBeUndefined();
  expect(match('GET', '/owned/EE')?.path).toBe('/owned/:id');
});
it('classifies all top-level arrays and rejects unreviewed additions', () => {
  expect(assertViewPolicies(endpoints)).toMatchObject({ operations: 69, fields: 95 });
  expect(() =>
    assertViewPolicies([
      ...endpoints,
      {
        method: 'get',
        path: '/unreviewed',
        response: z.object({ rows: z.array(z.object({ id: z.string() })) }),
      },
    ]),
  ).toThrow('Unclassified collection field');
});
