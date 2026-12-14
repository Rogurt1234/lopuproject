import { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { utcTimestamp } from '../../db/timestamps.js';
function countryClause(table: 'Article' | 'WorldEvent', iso2: string) {
  const column = Prisma.raw(`"${table}"."countries"`);
  return Prisma.sql`${column} @> ${JSON.stringify([{ iso2 }])}::jsonb`;
}
function visibleClause(table: 'Article' | 'WorldEvent') {
  const story = Prisma.raw(`"${table}"."storyId"`);
  return Prisma.sql`NOT EXISTS (SELECT 1 FROM "StoryCuration" c WHERE c."storyId"=${story} AND c."mode"='hide' AND c."expiresAt">${utcTimestamp(new Date())})`;
}
export async function countryEventIds(
  iso2: string,
  input: { from?: Date; to?: Date; since?: Date; limit: number; order: 'importance' | 'time' },
) {
  const clauses = [
    countryClause('WorldEvent', iso2),
    visibleClause('WorldEvent'),
    ...(input.from ? [Prisma.sql`"startedAt">=${utcTimestamp(input.from)}`] : []),
    ...(input.to ? [Prisma.sql`"startedAt"<${utcTimestamp(input.to)}`] : []),
    ...(input.since ? [Prisma.sql`"updatedAt">=${utcTimestamp(input.since)}`] : []),
  ];
  const order =
    input.order === 'importance'
      ? Prisma.sql`"importance" DESC,"updatedAt" DESC,"id" DESC`
      : Prisma.sql`"startedAt" DESC,"id" DESC`;
  return db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT "id" FROM "WorldEvent" WHERE ${Prisma.join(clauses, ' AND ')} ORDER BY ${order} LIMIT ${input.limit}`,
  );
}
export async function countryArticleIds(iso2: string, from: Date, to: Date, limit: number) {
  return db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT "id" FROM "Article" WHERE ${countryClause('Article', iso2)} AND ${visibleClause('Article')} AND "publishedAt">=${utcTimestamp(from)} AND "publishedAt"<${utcTimestamp(to)} ORDER BY "publishedAt" DESC,"id" DESC LIMIT ${limit}`,
  );
}
