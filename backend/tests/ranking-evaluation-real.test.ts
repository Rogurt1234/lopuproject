import { it, expect, vi, afterEach } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { evaluateCurrentNews } from '../src/services/ranking-evaluation/real.js';
const mode = config.MOCK_MODE;
afterEach(() => {
  config.MOCK_MODE = mode;
  vi.restoreAllMocks();
});
it('refuses real evaluation in mock mode before DB access', async () => {
  config.MOCK_MODE = true;
  const spy = vi.spyOn(db.article, 'findMany');
  await expect(evaluateCurrentNews()).rejects.toThrow('refuses mock');
  expect(spy).not.toHaveBeenCalled();
});
it('reports missing real aggregate history honestly and makes only bounded public/aggregate reads', async () => {
  config.MOCK_MODE = false;
  const articles = vi.spyOn(db.article, 'findMany').mockResolvedValue([]),
    counters = vi.spyOn(db.analyticsCounter, 'groupBy').mockResolvedValue([]);
  const result = await evaluateCurrentNews(new Date('2026-12-04T09:00:00Z'));
  expect(result.engagement).toEqual({
    available: false,
    reason: 'NO_CONSENTED_AGGREGATES',
    from: '2026-11-27',
    to: '2026-12-03',
    counts: null,
  });
  expect(articles).toHaveBeenCalledWith(
    expect.objectContaining({
      take: 5000,
      where: expect.objectContaining({ origin: 'real', source: { active: true } }),
    }),
  );
  expect(counters).toHaveBeenCalledWith({
    by: ['kind'],
    where: { origin: 'real', feature: 'news', day: { gte: '2026-11-27', lte: '2026-12-03' } },
    _sum: { count: true },
  });
  expect(JSON.stringify(articles.mock.calls)).not.toMatch(/include|userId|deviceId/);
});
it('never promotes aggregate taps into article click-through or historical replay', async () => {
  config.MOCK_MODE = false;
  vi.spyOn(db.article, 'findMany').mockResolvedValue([]);
  vi.spyOn(db.analyticsCounter, 'groupBy').mockResolvedValue([
    { kind: 'tap', _sum: { count: 4n } },
    { kind: 'scene.view', _sum: { count: 3n } },
  ] as Awaited<ReturnType<typeof db.analyticsCounter.groupBy>>);
  const result = await evaluateCurrentNews(new Date('2026-12-04T09:00:00Z'));
  expect(result.engagement).toMatchObject({
    available: true,
    reason: 'NO_HISTORICAL_SLATES',
    counts: { sceneViews: 3, taps: 4, qrScans: 0, skips: 0 },
  });
  expect(result.policies.every((p) => p.replay.clickThroughRate === null)).toBe(true);
});
it('rejects unsafe integer aggregation rather than silently rounding counters', async () => {
  config.MOCK_MODE = false;
  vi.spyOn(db.article, 'findMany').mockResolvedValue([]);
  vi.spyOn(db.analyticsCounter, 'groupBy').mockResolvedValue([
    { kind: 'tap', _sum: { count: BigInt(Number.MAX_SAFE_INTEGER) + 1n } },
  ] as Awaited<ReturnType<typeof db.analyticsCounter.groupBy>>);
  await expect(evaluateCurrentNews()).rejects.toThrow('safe report integer');
});
