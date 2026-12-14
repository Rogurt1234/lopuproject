import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import {
  defaultPreferences,
  getPreferences,
  persistPreferencesTransaction,
} from './preferences.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
type Filters = { lineIds?: string[]; directionIds?: string[] };
export async function saveFavouriteStop(
  userId: string,
  stopId: string,
  filters: Filters | null,
  requireExisting = false,
) {
  const defaults = await defaultPreferences();
  const result = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { id: userId }, select: { id: true } });
      const key = { userId_stopId: { userId, stopId } };
      const existing = await tx.favoriteStop.findUnique({ where: key });
      if (requireExisting && !existing)
        throw new AppError(404, 'STOP_NOT_FOUND', 'Saved stop not found.');
      if (
        filters !== null &&
        !existing &&
        (await tx.favoriteStop.count({ where: { userId } })) >= 100
      )
        throw new AppError(400, 'VALIDATION_ERROR', 'Save at most 100 favourite stops.');
      const row =
        filters === null
          ? (await tx.favoriteStop.deleteMany({ where: { userId, stopId } }), null)
          : await tx.favoriteStop.upsert({
              where: key,
              create: { userId, stopId, ...filters },
              update: filters,
              include: { stop: true },
            });
      const prefs = await getPreferences(userId, tx, defaults);
      prefs.transport.favouriteStops = (
        await tx.favoriteStop.findMany({
          where: { userId },
          orderBy: { stopId: 'asc' },
          select: { stopId: true },
        })
      ).map((value) => value.stopId);
      await persistPreferencesTransaction(tx, userId, prefs);
      return row;
    }),
  );
  await invalidateDeviceFeeds('preferences', userId);
  return result
    ? {
        ...result.stop,
        lineIds: z.array(z.string()).parse(result.lineIds),
        directionIds: z.array(z.string()).parse(result.directionIds),
      }
    : null;
}
