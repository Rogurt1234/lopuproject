import { db } from '../../db/client.js';
import { adminSourceSchema } from '../../api/admin-types.js';
import { dataOrigin } from '../../lib/data.js';
import { geoOrigin } from '../maps/store.js';
import { sourceHealth } from '../maps/sources.js';
import { metadata } from './common.js';
import { evaluateFeature } from '../flags/index.js';
import { officialFeedDecision } from '../official-sources/policy.js';

export async function adminSources() {
  const since = new Date(Date.now() - 86400000);
  const [feeds, attempts, samples, totals, recent, health, features, recentFeatures] =
    await Promise.all([
      db.newsSource.findMany({ orderBy: { id: 'asc' } }),
      db.feedFetch.groupBy({
        by: ['sourceId', 'status'],
        _max: { startedAt: true, finishedAt: true },
      }),
      db.feedFetch.groupBy({
        by: ['sourceId', 'status'],
        where: { startedAt: { gte: since }, status: { in: ['success', 'failed'] } },
        _count: true,
      }),
      db.article.groupBy({ by: ['sourceId'], where: dataOrigin(), _count: true }),
      db.article.groupBy({
        by: ['sourceId'],
        where: { ...dataOrigin(), firstSeenAt: { gte: since } },
        _count: true,
      }),
      sourceHealth({}),
      db.geoEvent.groupBy({ by: ['source'], where: geoOrigin(), _count: true }),
      db.geoEvent.groupBy({
        by: ['source'],
        where: { ...geoOrigin(), fetchedAt: { gte: since } },
        _count: true,
      }),
    ]);
  const failures = attempts.filter((row) => row.status === 'failed' && row._max.startedAt);
  const errors = failures.length
    ? await db.feedFetch.findMany({
        where: {
          OR: failures.map((row) => ({
            sourceId: row.sourceId,
            status: 'failed',
            startedAt: row._max.startedAt!,
          })),
        },
        select: { sourceId: true, error: true },
      })
    : [];
  const news = (await evaluateFeature('data.news', {})).decision;
  const newsBlocked = !news.enabled || news.reason === 'ACCOUNT_DISABLED';
  const official = await officialFeedDecision();
  const rss = feeds.map((feed) => {
    const block = newsBlocked
      ? news.reason === 'FLAGS_UNAVAILABLE'
        ? 'FEATURE_FLAGS_UNAVAILABLE'
        : 'FEATURE_DISABLED'
      : feed.official && !official.available
        ? official.reason === 'FLAGS_UNAVAILABLE'
          ? 'FEATURE_FLAGS_UNAVAILABLE'
          : 'FEATURE_DISABLED'
        : null;
    const observed = samples.filter((row) => row.sourceId === feed.id);
    const count = observed.reduce((sum, row) => sum + row._count, 0);
    const failed = observed.find((row) => row.status === 'failed')?._count ?? 0;
    const statuses = attempts.filter((row) => row.sourceId === feed.id);
    const lastAttempt =
      statuses
        .map((row) => row._max.startedAt)
        .filter((value): value is Date => value !== null)
        .sort((a, b) => +b - +a)[0] ?? null;
    const success = statuses.find((row) => row.status === 'success')?._max.finishedAt ?? null;
    const latestFailure = statuses.find((row) => row.status === 'failed')?._max.startedAt;
    return adminSourceSchema.parse({
      id: feed.id,
      name: feed.name,
      kind: 'rss',
      configured: feed.active,
      available:
        !block &&
        feed.active &&
        Boolean(success) &&
        (!latestFailure || +success! >= +latestFailure),
      lastAttemptAt: lastAttempt?.toISOString() ?? null,
      lastSuccessAt: success?.toISOString() ?? null,
      lastError: block ?? errors.find((row) => row.sourceId === feed.id)?.error ?? null,
      errorRate24h: count ? failed / count : null,
      errorSamples24h: count,
      storedItems: totals.find((row) => row.sourceId === feed.id)?._count ?? 0,
      items24h: recent.find((row) => row.sourceId === feed.id)?._count ?? 0,
      itemUnit: 'articles',
      metricsReason: count ? null : 'NOT_OBSERVED',
    });
  });
  const other = health.map((source) => {
    const stored = features.find((row) => row.source === source.id);
    return adminSourceSchema.parse({
      id: source.id,
      name: source.name,
      kind: stored ? 'map' : 'integration',
      configured: source.configured,
      available: source.available,
      lastAttemptAt: source.lastAttemptAt,
      lastSuccessAt: source.lastSuccessAt,
      lastError: source.lastError,
      errorRate24h: null,
      errorSamples24h: 0,
      storedItems: stored?._count ?? null,
      items24h: stored
        ? (recentFeatures.find((row) => row.source === source.id)?._count ?? 0)
        : null,
      itemUnit: stored ? 'features' : null,
      metricsReason: 'NOT_OBSERVED',
    });
  });
  return { sources: [...rss, ...other], ...metadata() };
}
