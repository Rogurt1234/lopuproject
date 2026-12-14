import type { Release } from '@prisma/client';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountActor, type AccountActor } from '../db/actor.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { AppError } from '../lib/errors.js';
import {
  releaseInput,
  releaseNote,
  releaseQuery,
  releaseList,
  deviceReleaseQuery,
  releaseSeenInput,
} from '../api/release-types.js';
import { metadata, requireCurrentAdmin } from './admin/common.js';
import { finishAdminAudit } from './admin/audit.js';
import { cached } from './cache.js';
import { evaluateFeature } from './flags/index.js';
export const releaseOrigin = () => 'real';
export const releaseDto = (row: Release) =>
  releaseNote.parse({
    id: row.id,
    version: row.version,
    channel: row.channel,
    title: row.title,
    notes: row.notes,
    publishedAt: row.publishedAt.toISOString(),
  });
export async function publishRelease(actorId: string, value: unknown, auditId?: string) {
  const input = releaseInput.parse(value),
    publishedAt = new Date(input.publishedAt),
    now = Date.now();
  if (
    +publishedAt > now + 30 * 86400000 ||
    +publishedAt < DateTime.fromMillis(now, { zone: 'UTC' }).minus({ years: 5 }).toMillis()
  )
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Release publication must be within five years past or30days ahead.',
    );
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, actorId);
      if (
        await tx.release.findUnique({
          where: {
            origin_version_channel: {
              origin: releaseOrigin(),
              version: input.version,
              channel: input.channel,
            },
          },
        })
      )
        throw new AppError(
          409,
          'RELEASE_CONFLICT',
          'Notes are already published for this version and channel.',
        );
      const row = await tx.release.create({
        data: { ...input, origin: releaseOrigin(), publishedAt },
      });
      await tx.apiCache.deleteMany({
        where: { key: { startsWith: 'releases:public:' + releaseOrigin() + ':' } },
      });
      await finishAdminAudit(tx, auditId, 201);
      return row;
    }),
  );
  return { release: releaseDto(row), ...metadata() };
}
export async function publicReleases(value: unknown) {
  const query = releaseQuery.parse(value),
    origin = releaseOrigin(),
    key = 'releases:public:' + origin + ':' + JSON.stringify(query);
  const cursor = query.cursor
    ? await db.release.findFirst({
        where: {
          id: query.cursor,
          origin,
          channel: query.channel,
          ...(query.version ? { version: query.version } : {}),
          publishedAt: { lte: new Date(), ...(query.since ? { gt: new Date(query.since) } : {}) },
        },
      })
    : null;
  if (query.cursor && !cursor) throw new AppError(400, 'INVALID_CURSOR', 'Unknown release cursor.');
  const result = await cached(key, 60000, releaseList.parse, async () => {
    const rows = await db.release.findMany({
      where: {
        origin,
        channel: query.channel,
        ...(query.version ? { version: query.version } : {}),
        publishedAt: { lte: new Date(), ...(query.since ? { gt: new Date(query.since) } : {}) },
        ...(cursor
          ? {
              OR: [
                { publishedAt: { lt: cursor.publishedAt } },
                { publishedAt: cursor.publishedAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });
    return {
      releases: rows.slice(0, query.limit).map(releaseDto),
      nextCursor: rows.length > query.limit ? rows[query.limit - 1]!.id : null,
      ...metadata(),
    };
  });
  return {
    ...result.data,
    releases: result.data.releases.filter((row) => +new Date(row.publishedAt) <= Date.now()),
    updatedAt: result.updatedAt,
    stale: result.stale,
  };
}
export async function deviceNotes(actor: AccountActor, value: unknown) {
  if (!actor.device)
    throw new AppError(401, 'DEVICE_AUTH_REQUIRED', 'Device authentication required.');
  if (
    !(await db.device.findFirst({
      where: { id: actor.device.id, ownerId: actor.userId, generation: actor.device.generation },
      select: { id: true },
    }))
  )
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  const query = deviceReleaseQuery.parse(value),
    { decision, stale } = await evaluateFeature('device.release-notes', {
      userId: actor.userId,
      deviceId: actor.device.id,
    }).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'FLAG_CONTEXT_MISMATCH')
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      throw error;
    });
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      const available = decision.enabled && decision.available,
        rows = available
          ? await tx.release.findMany({
              where: {
                origin: releaseOrigin(),
                version: query.version,
                channel: query.channel,
                publishedAt: { lte: new Date() },
                acknowledgements: {
                  none: { deviceId: actor.device!.id, generation: actor.device!.generation },
                },
              },
              orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
              take: 10,
            })
          : [];
      return {
        releases: rows.map(releaseDto),
        ...query,
        generation: actor.device!.generation,
        available,
        reason: available
          ? null
          : decision.reason === 'FLAGS_UNAVAILABLE'
            ? ('FLAGS_UNAVAILABLE' as const)
            : ('FEATURE_DISABLED' as const),
        ...metadata(),
        stale,
      };
    }),
  );
}
export async function acknowledgeRelease(actor: AccountActor, id: string, value: unknown) {
  if (!actor.device)
    throw new AppError(401, 'DEVICE_AUTH_REQUIRED', 'Device authentication required.');
  const input = releaseSeenInput.parse(value);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      const release = await tx.release.findFirst({
        where: { id, origin: releaseOrigin(), publishedAt: { lte: new Date() } },
      });
      if (!release) throw new AppError(404, 'RELEASE_NOT_FOUND', 'Release notes not found.');
      if (release.version !== input.version || release.channel !== input.channel)
        throw new AppError(
          409,
          'RELEASE_MISMATCH',
          'Release notes belong to a different runtime version or channel.',
        );
      const key = {
        releaseId: id,
        deviceId: actor.device!.id,
        generation: actor.device!.generation,
      };
      await tx.releaseAcknowledgement.upsert({
        where: { releaseId_deviceId_generation: key },
        create: key,
        update: {},
      });
    }),
  );
}
