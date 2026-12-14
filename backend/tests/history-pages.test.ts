import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { db } from '../src/db/client.js';
import { defaultPreferences } from '../src/services/preferences.js';
import { meRouter } from '../src/routes/me.js';
import { personalRouter } from '../src/routes/personal.js';
import { operationsRouter } from '../src/routes/operations.js';
import { endpoints } from '../src/api/schemas.js';
import { createHistoryQueries, assertHistoryPolicies } from '../src/api/conventions/histories.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { errorHandler } from '../src/lib/errors.js';
import { requestContext } from '../src/lib/request-context.js';

const userId = 'history-cursor-user',
  otherId = 'history-cursor-other',
  sourceId = 'history-cursor-source',
  jobName = 'history-cursor-test';
const stamp = new Date('2026-11-01T10:00:00Z'),
  ids = Array.from(
    { length: 121 },
    (_, index) => 'history-cursor-' + String(index).padStart(3, '0'),
  );
const app = express();
app.set('case sensitive routing', true);
app.use((req, _res, next) => {
  if (req.get('x-test-user') !== 'anonymous') {
    req.user = {
      id: req.get('x-test-user') ?? userId,
      email: 'history@example.invalid',
      displayName: 'History',
    };
    req.sessionId = req.get('x-test-session') ?? 'test-session';
    req.role = req.get('x-test-role') ?? 'user';
  }
  requestContext.run({ requestId: 'test' }, next);
});
app.use('/api/v1', createHistoryQueries(endpoints), createContractMiddleware(endpoints));
app.use('/api/v1/me', meRouter, personalRouter);
app.use('/api/v1/admin', operationsRouter);
app.use(errorHandler);
const get = (
  path: string,
  query: Record<string, string | number | undefined> = {},
  headers: Record<string, string> = {},
) =>
  request(app)
    .get('/api/v1' + path)
    .query(query)
    .set({ Accept: CANONICAL_JSON, ...headers });
beforeAll(async () => {
  await db.city.upsert({
    where: { id: 'tallinn' },
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    update: {},
  });
  await db.newsSource.create({
    data: {
      id: sourceId,
      name: 'Cursor source',
      feedUrl: 'https://example.invalid/rss',
      language: 'en',
    },
  });
  const document = await defaultPreferences();
  for (const id of [userId, otherId])
    await db.user.create({
      data: {
        id,
        email: id + '@example.invalid',
        displayName: 'History',
        passwordHash: 'not-a-login-hash',
        preferences: {
          create: {
            cityId: 'tallinn',
            sources: [sourceId],
            topics: [],
            watchlist: [],
            layout: ['news'],
            document: document as Prisma.InputJsonValue,
          },
        },
      },
    });
  await db.article.createMany({
    data: ids.map((id) => ({
      id,
      sourceId,
      guid: id,
      title: 'Cursor article ' + id,
      summary: 'Stored test article.',
      url: 'https://example.invalid/' + id,
      publishedAt: stamp,
      origin: 'fixture',
    })),
  });
  await db.savedArticle.createMany({
    data: ids.map((articleId) => ({ userId, articleId, savedAt: stamp })),
  });
  await db.readingHistory.createMany({
    data: ids.map((articleId) => ({ userId, articleId, openedAt: stamp })),
  });
  await db.notification.createMany({
    data: ids.map((id) => ({
      id,
      userId,
      type: 'electricity',
      title: 'Notification',
      body: 'Stored test notification.',
      deliveryDate: '2026-11-01',
      createdAt: stamp,
    })),
  });
  await db.jobRun.createMany({
    data: ids.map((id) => ({
      id,
      name: jobName,
      startedAt: stamp,
      status: 'success',
      trigger: 'audit',
    })),
  });
});
afterAll(async () => {
  vi.restoreAllMocks();
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.article.deleteMany({ where: { sourceId } });
  await db.newsSource.deleteMany({ where: { id: sourceId } });
  await db.jobRun.deleteMany({ where: { name: jobName } });
  await db.$disconnect();
});
for (const path of ['/me/saved', '/me/history', '/me/notifications', '/admin/jobs'])
  it('traverses more than100 stored rows with tied timestamps ' + path, async () => {
    const headers: Record<string, string> = path.startsWith('/admin/')
        ? { 'x-test-role': 'admin' }
        : {},
      query = path.startsWith('/admin/') ? { name: jobName } : {},
      actual: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 4; page++) {
      const response = await get(
        path,
        {
          ...query,
          pageSize: page === 0 ? 7 : page === 1 ? 19 : 200,
          ...(cursor ? { cursor } : {}),
        },
        headers,
      );
      expect(response.status, response.text).toBe(200);
      actual.push(
        ...response.body.data.items.map(
          (row: { id?: string; article?: { id: string } }) => row.id ?? row.article!.id,
        ),
      );
      if (path === '/me/notifications') expect(response.body.data.unreadCount).toBe(121);
      cursor = response.body.data.nextCursor;
      if (!cursor) break;
    }
    expect(actual).toEqual([...ids].reverse());
    expect(new Set(actual).size).toBe(121);
    expect(cursor).toBeNull();
  });
it('preserves legacy limits and supports the admin limit page-size alias', async () => {
  expect((await request(app).get('/api/v1/me/notifications')).body.notifications).toHaveLength(100);
  expect((await request(app).get('/api/v1/me/history')).body.items).toHaveLength(100);
  const response = await get(
    '/admin/jobs',
    { name: jobName, limit: 2 },
    { 'x-test-role': 'admin' },
  );
  expect(response.body.data.items).toHaveLength(2);
  expect(response.body.data.nextCursor).toBeTypeOf('string');
  expect(
    (await get('/admin/jobs', { name: jobName, limit: 2, pageSize: 3 }, { 'x-test-role': 'admin' }))
      .body.data.items,
  ).toHaveLength(3);
});
it('binds history tokens to owner, session, operation and filters', async () => {
  const first = await get('/me/saved', { pageSize: 2 }),
    cursor = first.body.data.nextCursor as string;
  const scopes: Record<string, string>[] = [
    { 'x-test-user': otherId },
    { 'x-test-session': 'new-session' },
  ];
  for (const headers of scopes) {
    const response = await get('/me/saved', { cursor }, headers);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CURSOR_EXPIRED');
  }
  expect((await get('/me/history', { cursor })).body.error.code).toBe('CURSOR_EXPIRED');
  const jobs = await get('/admin/jobs', { name: jobName, pageSize: 2 }, { 'x-test-role': 'admin' });
  expect(
    (
      await get(
        '/admin/jobs',
        { name: jobName, status: 'failed', cursor: jobs.body.data.nextCursor },
        { 'x-test-role': 'admin' },
      )
    ).body.error.code,
  ).toBe('CURSOR_EXPIRED');
});
it('keeps current authentication and administrator checks on continuations', async () => {
  expect(
    (await get('/me/saved', { cursor: 'invalid' }, { 'x-test-user': 'anonymous' })).status,
  ).toBe(401);
  expect((await get('/admin/jobs', { cursor: 'invalid' })).status).toBe(403);
  const response = await get('/me/saved', { cursor: 'invalid' });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('INVALID_CURSOR');
});
it('rechecks curation on a continuation without invalidating the entire live history', async () => {
  const first = await get('/me/saved', { pageSize: 2 }),
    storyId = 'history-cursor-hidden';
  await db.story.create({
    data: { id: storyId, title: 'Hidden story' },
  });
  await db.storyCuration.create({
    data: { storyId, mode: 'hide', expiresAt: new Date(Date.now() + 3600000) },
  });
  await db.article.update({ where: { id: ids.at(-3)! }, data: { storyId } });
  try {
    const response = await get('/me/saved', { pageSize: 2, cursor: first.body.data.nextCursor });
    expect(response.status, response.text).toBe(200);
    expect(response.body.data.items.map((row: { id: string }) => row.id)).toEqual([
      ids.at(-4),
      ids.at(-5),
    ]);
  } finally {
    await db.article.update({ where: { id: ids.at(-3)! }, data: { storyId: null } });
    await db.story.delete({ where: { id: storyId } });
  }
});
it('checks history policies against the original route schema', () => {
  expect(assertHistoryPolicies(endpoints)).toBe(4);
  expect(() => assertHistoryPolicies([])).toThrow('Obsolete history policy');
});
it('allows deleting a visited notification without skipping or duplicating the next row', async () => {
  const first = await get('/me/notifications', { pageSize: 2 }),
    cursor = first.body.data.nextCursor;
  await db.notification.delete({ where: { id: ids.at(-1)! } });
  const next = await get('/me/notifications', { cursor, pageSize: 2 });
  expect(next.status).toBe(200);
  expect(next.body.data.items.map((row: { id: string }) => row.id)).toEqual([
    ids.at(-3),
    ids.at(-4),
  ]);
});
it('returns a terminal empty history when tracking is disabled', async () => {
  const preferences = await db.preferences.findUniqueOrThrow({ where: { userId } }),
    document = preferences.document as Record<string, Prisma.InputJsonValue>;
  await db.preferences.update({
    where: { userId },
    data: { readingHistoryEnabled: false, document: { ...document, readingHistoryEnabled: false } },
  });
  try {
    const response = await get('/me/history');
    expect(response.status, response.text).toBe(200);
    expect(response.body.data).toEqual({ items: [], nextCursor: null, trackingEnabled: false });
  } finally {
    await db.preferences.update({
      where: { userId },
      data: { readingHistoryEnabled: true, document: { ...document, readingHistoryEnabled: true } },
    });
  }
});
it('uses real-clock expiry for history tokens', async () => {
  const first = await get('/me/saved', { pageSize: 2 }),
    now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 600001);
  try {
    const response = await get('/me/saved', { cursor: first.body.data.nextCursor });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CURSOR_EXPIRED');
  } finally {
    vi.restoreAllMocks();
  }
});
