import { afterAll, expect, it } from 'vitest';
import { db } from '../src/db/client.js';

afterAll(() => db.$disconnect());
it('provides the story-join and freshness indexes on the actual database provider', async () => {
  const rows = await db.$queryRaw<
    { name: string }[]
  >`SELECT indexname AS name FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'Article'`;
  expect(rows.map((row) => row.name)).toEqual(
    expect.arrayContaining([
      'Article_storyId_origin_publishedAt_id_idx',
      'Article_origin_fetchedAt_idx',
    ]),
  );
});
