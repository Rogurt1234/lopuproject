import type { Prisma, DeviceShown } from '@prisma/client';
import { db } from '../db/client.js';
export async function displayStoryHistory(history: DeviceShown[]) {
  if (!history.length) return new Map<string, DeviceShown>();
  const keys = [...new Set(history.map((row) => row.storyKey))],
    articles = await db.article.findMany({
      where: { id: { in: keys } },
      select: { id: true, storyId: true },
    }),
    byArticle = new Map(
      articles.flatMap((row) => (row.storyId ? [[row.id, row.storyId] as const] : [])),
    ),
    aliases = new Map(
      (
        await db.storyMerge.findMany({
          where: { id: { in: [...keys, ...byArticle.values()] } },
          select: { id: true, canonicalId: true },
        })
      ).map((row) => [row.id, row.canonicalId]),
    );
  return new Map(
    [...history]
      .sort((a, b) => +a.shownAt - +b.shownAt)
      .map((row) => {
        const key = byArticle.get(row.storyKey) ?? row.storyKey;
        return [aliases.get(key) ?? key, row] as const;
      }),
  );
}
export async function mergeDisplayStoryHistory(
  tx: Prisma.TransactionClient,
  canonical: string,
  aliases: string[],
) {
  const keys = [...new Set([canonical, ...aliases])],
    rows = await tx.deviceShown.findMany({
      where: { storyKey: { in: keys } },
      orderBy: [
        { shownAt: 'desc' },
        { outletCount: 'desc' },
        { importance: 'desc' },
        { isBreaking: 'desc' },
        { storyKey: 'asc' },
      ],
    }),
    seen = new Set<string>();
  for (const row of rows) {
    const identity = row.deviceId + ':' + row.generation;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const { deviceId, generation, shownAt, outletCount, importance, isBreaking } = row;
    await tx.deviceShown.upsert({
      where: { deviceId_generation_storyKey: { deviceId, generation, storyKey: canonical } },
      create: {
        deviceId,
        generation,
        storyKey: canonical,
        shownAt,
        outletCount,
        importance,
        isBreaking,
      },
      update: { shownAt, outletCount, importance, isBreaking },
    });
  }
  await tx.deviceShown.deleteMany({
    where: { storyKey: { in: keys.filter((key) => key !== canonical) } },
  });
}
