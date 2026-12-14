import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { logger } from '../logger.js';
import { runBackgroundJob } from '../lib/job-context.js';
import { localizedSector, type SectorLanguage } from '../lib/market-sectors.js';
import {
  indexHeatmapSchema,
  type IndexHeatmap,
  type MarketIndex,
} from '../api/index-heatmap-types.js';
import { indexReference, type IndexReference } from './index-references.js';
import {
  indexObservations,
  indexCacheTtl,
  tallinnPreviousSessionObservations,
  type IndexObservation,
} from './index-quotes.js';
import { writeCache, singleFlight } from './cache.js';
import { marketPolicyId, marketEntitlementError, licensedMarketMode } from './market-policy.js';
import { assertFeatureRule } from './flags/index.js';
import { recordSource } from './maps/sources.js';
const indices = ['sp500', 'eurostoxx50', 'omxt'] as const;
const key = (id: MarketIndex, previous: boolean) =>
  'index-heatmap:v38b:' + marketPolicyId() + ':' + id + (previous ? ':previous' : '');
const refreshAfter = new Map<string, number>();

export function beforeTallinnOpen(at: DateTime = DateTime.utc()) {
  const local = at.setZone('Europe/Tallinn');
  return local.weekday > 5 || local.hour < 10;
}

const usePreviousSession = (id: MarketIndex) =>
  id === 'omxt' && !licensedMarketMode() && beforeTallinnOpen();

export function buildIndexHeatmap(
  reference: IndexReference,
  observations: IndexObservation[],
  reason: string | null = null,
): IndexHeatmap {
  const bySymbol = new Map(observations.map((row) => [row.symbol, row]));
  const rows = reference.constituents.map((row) => {
    const observation = bySymbol.get(row.symbol);
    return {
      ...row,
      price: observation?.price ?? null,
      changePct: observation?.changePct ?? null,
      marketCap: observation?.marketCap && observation.marketCap > 0 ? observation.marketCap : null,
      observedAt: observation?.observedAt ?? null,
      live: false,
      delayed: true,
      isTop100: false as boolean | null,
    };
  });
  const capCount = rows.filter((row) => row.marketCap !== null).length,
    complete = reference.id === 'sp500' && capCount === rows.length;
  const top = new Set(
    complete
      ? [...rows]
          .sort((a, b) => b.marketCap! - a.marketCap! || a.symbol.localeCompare(b.symbol))
          .slice(0, 100)
          .map((row) => row.symbol)
      : [],
  );
  if (reference.id === 'sp500')
    for (const row of rows) row.isTop100 = complete ? top.has(row.symbol) : null;
  const sectorIds = [...new Set(rows.map((row) => localizedSector(row.sector, 'en').sectorId))];
  const sectors = sectorIds.sort().map((sectorId) => {
    const members = rows.filter((row) => localizedSector(row.sector, 'en').sectorId === sectorId),
      symbols = members
        .map(({ sector: _, ...row }) => row)
        .sort(
          (a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1) || a.symbol.localeCompare(b.symbol),
        );
    const rest = symbols.filter((row) => !row.isTop100),
      priced = rest.filter((row) => row.marketCap !== null && row.changePct !== null),
      denominator = priced.reduce((sum, row) => sum + row.marketCap!, 0),
      totalCap = rest.reduce((sum, row) => sum + (row.marketCap ?? 0), 0);
    return {
      ...localizedSector(sectorId, 'en'),
      symbols,
      others: complete
        ? {
            count: rest.length,
            pricedCount: rest.filter((row) => row.price !== null).length,
            marketCap: totalCap || null,
            changePct: denominator
              ? priced.reduce((sum, row) => sum + row.marketCap! * row.changePct!, 0) / denominator
              : null,
          }
        : null,
    };
  });
  const pricedCount = rows.filter((row) => row.price !== null).length,
    old = Date.now() - Date.parse(reference.observedAt) > 31 * 86400000;
  return indexHeatmapSchema.parse({
    index: reference.id,
    name:
      reference.id === 'sp500'
        ? 'S&P 500'
        : reference.id === 'omxt'
          ? 'OMX Tallinn GI'
          : 'EURO STOXX 50',
    currency: reference.id === 'sp500' ? 'USD' : 'EUR',
    constituentsAsOf: reference.asOf,
    constituentsUpdatedAt: reference.observedAt,
    constituentsStale: old,
    constituentCount: rows.length,
    pricedCount,
    marketCapCount: capCount,
    top100Complete: complete,
    marketCapBasis: 'provider-reported-symbol',
    sectors,
    attribution: [
      ...reference.sources,
      {
        name: licensedMarketMode() ? 'Twelve Data' : 'Nasdaq / Yahoo Finance (personal use)',
        url: licensedMarketMode()
          ? 'https://twelvedata.com/terms'
          : 'https://www.nasdaq.com/terms-of-use',
        license: licensedMarketMode()
          ? 'Configured external-display agreement and per-symbol entitlement required'
          : 'Personal/noncommercial use; no redistribution licence inferred',
      },
    ],
    available: pricedCount > 0,
    reason:
      reason ??
      (pricedCount === 0
        ? 'QUOTES_UNAVAILABLE'
        : pricedCount < rows.length || capCount < rows.length
          ? 'PARTIAL_COVERAGE'
          : null),
    updatedAt:
      observations.flatMap((row) => (row.observedAt ? [row.observedAt] : [])).sort()[0] ??
      reference.observedAt,
    stale: old || observations.some((row) => row.stale),
  });
}
export async function refreshIndexHeatmap(id: MarketIndex, previous = usePreviousSession(id)) {
  await assertFeatureRule('data.markets');
  const cacheKey = key(id, previous);
  return singleFlight(cacheKey, async () => {
    if (licensedMarketMode() && marketEntitlementError()) return;
    const reference = await indexReference(id);
    try {
      const { observations, previousTradingDay } = previous
        ? await tallinnPreviousSessionObservations()
        : { observations: await indexObservations(reference), previousTradingDay: undefined };
      const value = { ...buildIndexHeatmap(reference, observations), previousTradingDay };
      if (!value.available) throw new Error('INDEX_QUOTES_UNAVAILABLE');
      await writeCache(cacheKey, value, indexCacheTtl(id), 'real');
      await recordSource('market-data', true);
    } catch (error) {
      await recordSource('market-data', false, 'INDEX_QUOTES_UNAVAILABLE');
      throw error;
    }
  });
}
export async function refreshIndexHeatmaps() {
  const results = await Promise.allSettled(indices.map((id) => refreshIndexHeatmap(id)));
  if (results.every((result) => result.status === 'rejected'))
    throw new Error('INDEX_HEATMAPS_UNAVAILABLE');
}
function requestRefresh(id: MarketIndex, previous: boolean) {
  const cacheKey = key(id, previous);
  if ((refreshAfter.get(cacheKey) ?? 0) > Date.now()) return;
  refreshAfter.set(cacheKey, Date.now() + 60000);
  void runBackgroundJob('index-heatmap-on-demand', () => refreshIndexHeatmap(id, previous)).catch(
    (error) => logger.warn({ index: id, err: error }, 'Index heatmap refresh failed'),
  );
}
export async function indexHeatmap(id: MarketIndex, language: SectorLanguage = 'en') {
  await assertFeatureRule('data.markets');
  let result: IndexHeatmap;
  if (licensedMarketMode() && marketEntitlementError())
    result = buildIndexHeatmap(await indexReference(id), [], marketEntitlementError());
  else {
    if (licensedMarketMode()) await assertFeatureRule('integration.twelve-data');
    const previous = usePreviousSession(id);
    const row = await db.apiCache.findUnique({ where: { key: key(id, previous) } }),
      parsed = row?.origin === 'real' ? indexHeatmapSchema.safeParse(row.payload) : null;
    result = parsed?.success ? parsed.data : buildIndexHeatmap(await indexReference(id), []);
    if (!parsed?.success || row!.expiresAt.getTime() < Date.now()) {
      result = { ...result, stale: result.available || result.stale };
      requestRefresh(id, previous);
    }
  }
  return {
    ...result,
    sectors: result.sectors.map((sector) => ({
      ...sector,
      ...localizedSector(sector.sectorId, language),
    })),
  };
}
