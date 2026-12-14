import type { Device } from '@prisma/client';
import type { z } from 'zod';
import { deviceFeedSchema, type DisplayScene } from '../api/device-types.js';
import { db } from '../db/client.js';

const comparable = ({ createdAt: _createdAt, expiresAt: _expiresAt, ...scene }: DisplayScene) =>
  JSON.stringify(scene);
export async function changedFeed(
  device: Device,
  feed: z.infer<typeof deviceFeedSchema>,
  since: string | undefined,
) {
  if (!since) return feed;
  const base =
    since === feed.feedVersion
      ? feed
      : await db.devicePlan
          .findFirst({
            where: { id: since, deviceId: device.id, generation: device.generation },
            select: { payload: true },
          })
          .then((row) => {
            const view = deviceFeedSchema.safeParse(row?.payload);
            return view.success && view.data.feedVersion === since ? view.data : null;
          });
  if (!base) return feed;
  const prior = new Map(base.scenes.map((item) => [item.id, comparable(item)]));
  const ids = feed.scenes.map(({ id }) => id);
  const current = new Set(ids);
  return {
    ...feed,
    scenes: feed.scenes.filter((item) => comparable(item) !== prior.get(item.id)),
    delta: {
      fromVersion: since,
      removedSceneIds: base.scenes.filter(({ id }) => !current.has(id)).map(({ id }) => id),
      sceneOrder: ids,
    },
  };
}
