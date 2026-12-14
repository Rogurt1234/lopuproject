import { beforeAll, afterAll, afterEach, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { databaseWrite } from '../src/db/write.js';
import {
  invalidateNewsRankings,
  newsRankingRevision,
} from '../src/services/news-ranking-revision.js';
const prefix = 'revision-' + randomUUID(),
  keys = ['news:ranking-revision:v1:real', 'news:ranking-revision:v1:fixture'];
beforeAll(async () => {
  await seed();
});
afterEach(async () => {
  await db.apiCache.deleteMany({
    where: { OR: [{ key: { in: keys } }, { key: { startsWith: prefix } }] },
  });
});
afterAll(async () => {
  await db.$disconnect();
});
it('publishes the revision only when its associated database work commits', async () => {
  const first = await newsRankingRevision(),
    failure = new Error('forced rollback');
  await expect(
    databaseWrite(() =>
      db.$transaction(async (tx) => {
        await invalidateNewsRankings(tx);
        await tx.apiCache.create({
          data: { key: prefix, payload: {}, fetchedAt: new Date(), expiresAt: new Date() },
        });
        throw failure;
      }),
    ),
  ).rejects.toBe(failure);
  expect(await newsRankingRevision()).toEqual(first);
  expect(await db.apiCache.findUnique({ where: { key: prefix } })).toBeNull();
  const token = await databaseWrite(() => db.$transaction((tx) => invalidateNewsRankings(tx)));
  expect((await newsRankingRevision()).token).toBe(token);
  expect(token).not.toBe(first.token);
});
it('commits concurrent invalidations and all associated rows without bulk ranking updates', async () => {
  const tokens = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      databaseWrite(() =>
        db.$transaction(
          async (tx) => {
            await tx.apiCache.create({
              data: {
                key: prefix + i,
                payload: { index: i },
                fetchedAt: new Date(),
                expiresAt: new Date(),
              },
            });
            return invalidateNewsRankings(tx);
          },
          { timeout: 30000 },
        ),
      ),
    ),
  );
  expect(new Set(tokens).size).toBe(12);
  expect(await db.apiCache.count({ where: { key: { startsWith: prefix } } })).toBe(12);
  expect(tokens).toContain((await newsRankingRevision()).token);
});
it('ignores retired fixture revisions and validates both the cache row and payload origins', async () => {
  const real = await databaseWrite(() => db.$transaction((tx) => invalidateNewsRankings(tx)));
  const fixture = await db.apiCache.create({
    data: {
      key: keys[1]!,
      origin: 'fixture',
      payload: { version: 1, origin: 'fixture', token: randomUUID() },
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  expect((await newsRankingRevision()).token).toBe(real);
  await db.apiCache.update({ where: { key: keys[0] }, data: { payload: fixture.payload! } });
  expect((await newsRankingRevision()).token).toBe('initial');
  await databaseWrite(() => db.$transaction((tx) => invalidateNewsRankings(tx)));
  await db.apiCache.update({ where: { key: keys[0] }, data: { origin: 'fixture' } });
  expect((await newsRankingRevision()).token).toBe('initial');
});
