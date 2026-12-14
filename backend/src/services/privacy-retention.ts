import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { DateTime } from 'luxon';
import { config } from '../config.js';

export async function privacyRetention(now = new Date()) {
  const ago = (days: number) => new Date(+now - days * 86400000);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const today = DateTime.fromJSDate(now, { zone: 'Europe/Tallinn' }).startOf('day');
      await tx.calendarEvent.deleteMany({ where: { OR: [
        { endsAt: { lt: today.minus({ days: 7 }).toJSDate() } },
        { startsAt: { gte: today.plus({ days: 61 }).toJSDate() } },
      ] } });
      await tx.calendarSnapshot.deleteMany({ where: { from: { lt: today.minus({ days: 7 }).toJSDate() } } });
      await tx.clientError.deleteMany({
        where: { createdAt: { lt: ago(config.CLIENT_ERROR_RETENTION_DAYS) } },
      });
      await tx.feedbackReport.deleteMany({
        where: {
          createdAt: {
            lt: DateTime.fromJSDate(now, { zone: 'utc' }).minus({ months: 13 }).toJSDate(),
          },
        },
      });
      await tx.adminAudit.deleteMany({
        where: {
          createdAt: {
            lt: DateTime.fromJSDate(now, { zone: 'utc' }).minus({ months: 13 }).toJSDate(),
          },
        },
      });
      await tx.adminBroadcast.deleteMany({ where: { createdAt: { lt: ago(30) } } });
      await tx.deviceLogRequest.updateMany({
        where: {
          OR: [{ consent: { expiresAt: { lte: now } } }, { consent: { revokedAt: { not: null } } }],
        },
        data: { records: [], resultHash: null },
      });
      await tx.deviceLogConsent.deleteMany({ where: { expiresAt: { lt: ago(30) } } });
      await tx.adminJobRequest.deleteMany({ where: { finishedAt: { lt: ago(90) } } });
      await tx.deviceEngagement.deleteMany({ where: { occurredAt: { lt: ago(90) } } });
      await tx.deviceAction.deleteMany({ where: { createdAt: { lt: ago(14) } } });
      await tx.releaseAcknowledgement.deleteMany({
        where: {
          seenAt: {
            lt: DateTime.fromJSDate(now, { zone: 'utc' }).minus({ months: 13 }).toJSDate(),
          },
        },
      });
      await tx.device.updateMany({
        where: { lastSeenAt: { lt: ago(14) } },
        data: { health: Prisma.DbNull },
      });
      await tx.notification.deleteMany({ where: { createdAt: { lt: ago(90) } } });
      await tx.apiCache.deleteMany({
        where: {
          expiresAt: { lte: now },
          OR: [
            { key: { startsWith: 'device:feed-revision:' } },
            { key: { startsWith: 'daily:radar-tile:' } },
          ],
        },
      });
      const active = (await tx.transitFeed.findMany({ select: { generation: true } })).map(
        (row) => row.generation,
      );
      await tx.transitDeparture.deleteMany({
        where: {
          createdAt: { lt: ago(1) },
          ...(active.length ? { generation: { notIn: active } } : {}),
        },
      });
    }),
  );
}
