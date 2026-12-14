import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { visibleArticleWhere } from '../admin/curation.js';
import { evaluateRanking } from './evaluate.js';
import { evaluationReport } from './schema.js';
export async function evaluateCurrentNews(at = new Date()) {
  const today = DateTime.fromJSDate(at, { zone: 'Europe/Tallinn' }).startOf('day'),
    from = today.minus({ days: 7 }).toISODate()!,
    to = today.minus({ days: 1 }).toISODate()!;
  const [articles, counters] = await Promise.all([
    db.article.findMany({
      where: {
        ...visibleArticleWhere(),
        origin: 'real',
        source: { active: true },
        publishedAt: { gte: new Date(+at - 48 * 3600000), lte: at },
        firstSeenAt: { lte: at },
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: 5000,
      select: {
        id: true,
        sourceId: true,
        title: true,
        summary: true,
        publishedAt: true,
        firstSeenAt: true,
        category: true,
        topic: true,
        storyId: true,
        region: true,
        normalizedUrl: true,
        reEmittedAt: true,
      },
    }),
    db.analyticsCounter.groupBy({
      by: ['kind'],
      where: { origin: 'real', feature: 'news', day: { gte: from, lte: to } },
      _sum: { count: true },
    }),
  ]);
  const result = evaluateRanking(
    {
      version: 1,
      origin: 'real',
      cases: [
        {
          id: 'current-public-news',
          asOf: at.toISOString(),
          candidates: articles.map((row) => ({
            ...row,
            publishedAt: row.publishedAt.toISOString(),
            firstSeenAt: row.firstSeenAt.toISOString(),
            reEmittedAt: row.reEmittedAt?.toISOString() ?? null,
          })),
        },
      ],
    },
    at,
  );
  const count = (kind: string) => {
    const value = counters.find((row) => row.kind === kind)?._sum.count ?? 0n;
    if (value > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error('Aggregate exceeds safe report integer.');
    return Number(value);
  };
  result.engagement = {
    available: counters.length > 0,
    reason: counters.length ? 'NO_HISTORICAL_SLATES' : 'NO_CONSENTED_AGGREGATES',
    from,
    to,
    counts: counters.length
      ? {
          sceneViews: count('scene.view'),
          taps: count('tap'),
          qrScans: count('qr.scan'),
          skips: count('scene.skip'),
        }
      : null,
  };
  return evaluationReport.parse(result);
}
