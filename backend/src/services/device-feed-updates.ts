import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { publishDeviceStream } from './stream.js';
const revisionKey = (userId?: string) =>
  'device:feed-revision:' + (userId ? 'user:' + userId : 'global');
const revisionSchema = z.object({ revision: z.uuid() });
export async function deviceFeedRevision(userId: string) {
  const rows = await db.apiCache.findMany({
    where: {
      key: { in: [revisionKey(), revisionKey(userId)] },
      origin: 'real',
      expiresAt: { gt: new Date() },
    },
    orderBy: { key: 'asc' },
  });
  return rows.map((row) => row.key + ':' + revisionSchema.parse(row.payload).revision).join('|');
}
export async function invalidateDeviceFeeds(
  reason:
    | 'news'
    | 'electricity'
    | 'forecast'
    | 'preferences'
    | 'engagement'
    | 'calendar'
    | 'household',
  userId?: string,
) {
  (await import('./screen.js')).invalidateScreenSnapshots(userId);
  (await import('./read-snapshots.js')).invalidateReadSnapshots(userId);
  if (reason === 'electricity' || reason === 'preferences')
    (await import('./energy-data.js')).invalidateEnergySummaries();
  const now = new Date(),
    key = revisionKey(userId),
    devices: Prisma.DeviceWhereInput = { ownerId: userId ?? { not: null } },
    data = {
      payload: { revision: randomUUID() },
      origin: 'real',
      fetchedAt: now,
      expiresAt: new Date(+now + 30 * 86400000),
    };
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (
        userId &&
        !(await tx.user.updateMany({ where: { id: userId }, data: { id: userId } })).count
      )
        return;
      await tx.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
      await tx.devicePlan.updateMany({
        where: { device: devices, expiresAt: { gt: now } },
        data: { expiresAt: now },
      });
    }),
  );
  let cursor: string | undefined,
    notified = 0;
  for (;;) {
    const page = await db.device.findMany({
      where: {
        ...devices,
        lastSeenAt: { gte: new Date(+now - 86400000) },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, generation: true },
      orderBy: { id: 'asc' },
      take: 200,
    });
    for (const device of page) {
      await publishDeviceStream(
        'device.feed.updated',
        {
          deviceId: device.id,
          generation: device.generation,
          reason,
          updatedAt: now.toISOString(),
        },
        device.id,
        device.generation,
      );
      notified++;
    }
    if (page.length < 200) break;
    cursor = page.at(-1)!.id;
  }
  return { notified };
}
