import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { within } from '../../lib/deadline.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import {
  officialStatusCache,
  officialSourceCatalogue,
  type OfficialSourceReason,
} from '../../api/official-source-types.js';
import { singleFlight } from '../cache.js';
import { officialDefinitions, VERIFIED_OFFICIAL_FEEDS } from './definitions.js';
import { officialOrigin, officialIngestionBlock, officialReasonText } from './policy.js';
async function statusSnapshot() {
  const ids = VERIFIED_OFFICIAL_FEEDS.map((source) => source.id),
    [sources, successes] = await Promise.all([
      db.newsSource.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          active: true,
          official: true,
          fetches: {
            orderBy: { startedAt: 'desc' },
            take: 1,
            select: { status: true, startedAt: true, finishedAt: true },
          },
        },
      }),
      db.feedFetch.groupBy({
        by: ['sourceId'],
        where: { sourceId: { in: ids }, status: 'success' },
        _max: { finishedAt: true },
      }),
    ]);
  return officialStatusCache.parse({
    origin: officialOrigin(),
    rows: sources.map((source) => ({
      id: source.id,
      active: source.active,
      official: source.official,
      lastSuccessfulFetch:
        successes.find((row) => row.sourceId === source.id)?._max.finishedAt?.toISOString() ?? null,
      lastFetch: source.fetches[0]
        ? {
            status: source.fetches[0].status,
            startedAt: source.fetches[0].startedAt.toISOString(),
            finishedAt: source.fetches[0].finishedAt?.toISOString() ?? null,
          }
        : null,
    })),
  });
}
export async function officialSources() {
  const key = 'official-source-status:v24:' + officialOrigin(),
    old = await db.apiCache.findUnique({ where: { key } }),
    parsed = officialStatusCache.safeParse(old?.payload);
  const entry =
    old &&
    old.origin === officialOrigin() &&
    parsed.success &&
    parsed.data.origin === officialOrigin() &&
    Date.now() - +old.fetchedAt <= 86400000 &&
    +old.fetchedAt <= Date.now() + 60000
      ? { row: old, payload: parsed.data }
      : null;
  let payload = entry?.payload,
    updatedAt = entry?.row.fetchedAt.toISOString(),
    stale = false;
  if (!entry || +entry.row.expiresAt <= Date.now()) {
    try {
      const loaded = await within(
        singleFlight(key, async () => {
          const snapshot = await statusSnapshot(),
            now = new Date(),
            data = {
              payload: snapshot,
              origin: officialOrigin(),
              fetchedAt: now,
              expiresAt: new Date(+now + 60000),
            };
          await databaseWrite(() =>
            db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data }),
          );
          return { payload: snapshot, fetchedAt: now };
        }),
        2400,
      );
      payload = loaded.payload;
      updatedAt = loaded.fetchedAt.toISOString();
    } catch (error) {
      if (!entry)
        throw new AppError(
          503,
          'OFFICIAL_SOURCES_UNAVAILABLE',
          'Official publisher status is temporarily unavailable.',
        );
      payload = entry.payload;
      stale = true;
      logger.warn({ err: error }, 'Official publisher status cache used after reload failure');
    }
  }
  if (!payload || !updatedAt)
    throw new AppError(
      503,
      'OFFICIAL_SOURCES_UNAVAILABLE',
      'Official publisher status is temporarily unavailable.',
    );
  const blocked = await officialIngestionBlock(),
    byId = new Map(payload.rows.map((row) => [row.id, row]));
  const sources = officialDefinitions.sources.map((definition) => {
    const row = definition.sourceId ? byId.get(definition.sourceId) : undefined;
    const reason: OfficialSourceReason | null =
      !definition.sourceId || !definition.feedUrl
        ? 'RSS_NOT_VERIFIED'
        : (blocked ??
          (!row || !row.official
            ? 'NOT_CONFIGURED'
            : !row.active
              ? 'SOURCE_DISABLED'
              : row.lastFetch?.status === 'failed'
                ? 'UPSTREAM_UNAVAILABLE'
                : null));
    return {
      ...definition,
      available: reason === null,
      reason,
      reasonText: reason ? officialReasonText[reason] : null,
      lastSuccessfulFetch: row?.lastSuccessfulFetch ?? null,
      lastFetch: row?.lastFetch ?? null,
    };
  });
  return officialSourceCatalogue.parse({
    label: officialDefinitions.label,
    notice: officialDefinitions.notice,
    sources,
    updatedAt,
    stale,
  });
}
