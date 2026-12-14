import { db } from '../../db/client.js';
import { config } from '../../config.js';
import { writeCache, singleFlight } from '../cache.js';
import { layerIds, type LayerId, type BBox } from '../../api/v4-types.js';
import {
  sourceHealth,
  recordSource,
  definitions,
  sourceConfigured,
  type SourceId,
} from './sources.js';
import { timeRange, flightBox } from './geo.js';
import { earthquakes, natural, disasters, wildfires } from './hazards.js';
import { conflict } from './conflict.js';
import { europeanWarnings, estonianWarnings } from './warnings.js';
import { flights } from './flights.js';
import { saveObservations, storedFeatures, type Observation } from './store.js';
import { projectionFreshness, projectionStoryOrigin } from '../story-projection-state.js';
import { countryTagsSchema, locationSchema } from '../../api/article.js';
import { trafficPositions, renderViewport } from './traffic.js';
import { unavailableLayerReasons } from './availability.js';
import { within } from '../../lib/deadline.js';
import { assertFeatureRule, effectiveFeatures } from '../flags/index.js';
const names: Record<LayerId, [string, string, string, number, SourceId[]]> = {
  earthquakes: ['Maavärinad', 'Earthquakes', 'hazards', 300, ['usgs']],
  natural: ['Loodussündmused', 'Natural events', 'hazards', 900, ['eonet', 'gdacs']],
  disasters: ['Katastroofihoiatused', 'Disaster alerts', 'hazards', 900, ['gdacs']],
  wildfires: ['Tulekahjud', 'Active fires', 'hazards', 900, ['firms']],
  'news-events': ['Uudissündmused', 'News events', 'news', 60, ['news-events']],
  conflict: ['Konfliktide kajastus', 'Conflict coverage', 'news', 900, ['gdelt']],
  'weather-alerts': [
    'Ilmahoiatused',
    'Weather warnings',
    'weather',
    600,
    ['weather-ee', 'meteoalarm'],
  ],
  flights: ['Lennuliiklus', 'Flights', 'transport', 60, ['opensky']],
  ships: ['Laevaliiklus', 'Ships', 'transport', 5, ['aisstream']],
  cables: [
    'Merekaablid ja torud',
    'Subsea cables and pipelines',
    'infrastructure',
    0,
    ['infrastructure'],
  ],
  energy: ['Energiataristu', 'Energy infrastructure', 'infrastructure', 0, ['infrastructure']],
};
export async function listLayers() {
  const decisions = new Map((await effectiveFeatures()).flags.map((row) => [row.key, row]));
  const blocked = (id: LayerId) => {
    const flag = decisions.get('layer.' + id);
    return flag && !flag.enabled
      ? flag.reason === 'FLAGS_UNAVAILABLE'
        ? ('FEATURE_FLAGS_UNAVAILABLE' as const)
        : ('FEATURE_DISABLED' as const)
      : null;
  };
  const policyReason = (id: LayerId) =>
    unavailableLayerReasons([
      {
        id: 'feature-flags',
        configured: true,
        available: false,
        lastAttemptAt: null,
        lastError: blocked(id),
      },
    ]);
  const health = await within(sourceHealth(), 800).catch(() =>
      definitions.map(([id, name, attribution, licenseUrl]) => ({
        id,
        name,
        attribution,
        licenseUrl,
        configured: sourceConfigured(id),
        available: false,
        lastAttemptAt: null,
        lastSuccessAt: null,
        lastError: sourceConfigured(id)
          ? 'DATABASE_UNAVAILABLE'
          : id === 'opensky'
            ? 'LICENSE_REQUIRED'
            : 'KEY_NOT_CONFIGURED',
      })),
    ),
    byId = new Map(health.map((row) => [row.id, row])),
    mapSources = new Set(Object.values(names).flatMap((layer) => layer[4]));
  return {
    layers: layerIds.map((id) => ({
      id,
      name_et: names[id][0],
      name_en: names[id][1],
      category: names[id][2],
      updateInterval: names[id][3],
      sourceIds: names[id][4],
      attribution: names[id][4]
        .map((source) => definitions.find((d) => d[0] === source)?.[2] ?? source)
        .join('; '),
      available: !blocked(id) && names[id][4].some((source) => byId.get(source)?.available),
      reason:
        blocked(id) ??
        (names[id][4].some((source) => byId.get(source)?.available)
          ? null
          : names[id][4].some((source) => byId.get(source)?.lastError === 'DATABASE_UNAVAILABLE')
            ? 'DATABASE_UNAVAILABLE'
            : (unavailableLayerReasons(
                health.filter((source) => names[id][4].includes(source.id)),
              )[0]?.code ?? 'NOT_FETCHED')),
      unavailableReasons: blocked(id)
        ? policyReason(id)
        : unavailableLayerReasons(health.filter((source) => names[id][4].includes(source.id))),
    })),
    updatedAt: new Date().toISOString(),
    stale: health.some(
      (row) =>
        mapSources.has(row.id) &&
        row.configured &&
        row.lastError !== null &&
        row.lastError !== 'KEY_NOT_CONFIGURED' &&
        row.lastError !== 'FEATURE_DISABLED',
    ),
  };
}
async function newsObservations() {
  const rows = await db.worldEvent.findMany({
    where: {
      ...(await import('../admin/curation.js')).visibleEventWhere(),
      story: projectionStoryOrigin(),
      startedAt: { gte: new Date(Date.now() - 36 * 3600_000) },
    },
  });
  const articles = await db.article.findMany({
    where: {
      id: {
        in: rows.flatMap((row) =>
          Array.isArray(row.articleIds)
            ? row.articleIds.filter((id): id is string => typeof id === 'string')
            : [],
        ),
      },
    },
    select: { id: true, url: true },
  });
  const urls = new Map(articles.map((row) => [row.id, row.url]));
  const observations: Observation[] = rows.map((row) => {
    const location = locationSchema.parse(row.location);
    return {
      externalId: row.id,
      title: row.title,
      geometry: { type: 'Point', coordinates: [location.lon, location.lat] },
      severity: row.importance,
      startedAt: row.startedAt,
      endedAt: new Date(+row.startedAt + 36 * 3600_000),
      updatedAt: row.updatedAt,
      expiresAt: new Date(+row.startedAt + 36 * 3600_000),
      source: 'news-events',
      sourceUrl: Array.isArray(row.articleIds)
        ? (row.articleIds
            .map((id) => (typeof id === 'string' ? urls.get(id) : undefined))
            .find((url): url is string => Boolean(url)) ?? 'https://news.err.ee/')
        : 'https://news.err.ee/',
      countries: countryTagsSchema.parse(row.countries).map((tag) => tag.iso2),
      data: {
        eventId: row.id,
        outletCount: row.outletCount,
        isBreaking: row.isBreaking,
        category: row.category,
        articleIds: row.articleIds,
      },
    };
  });
  const freshness = await projectionFreshness(
    'events',
    rows.length ? new Date(Math.max(...rows.map((row) => +row.updatedAt))) : null,
  );
  if (!freshness.stale) await recordSource('news-events', true);
  return { data: observations, available: true, ...freshness };
}
export async function refreshLayer(id: LayerId, bbox?: BBox) {
  await assertFeatureRule('layer.' + id);
  if (id === 'wildfires') await assertFeatureRule('integration.firms');
  if (id === 'flights') await assertFeatureRule('integration.opensky');
  if (id === 'ships') await assertFeatureRule('integration.ais');
  if (id === 'flights') flightBox(bbox);
  if (['ships', 'cables', 'energy'].includes(id)) return;
  return singleFlight(
    `map-refresh:${id}:${id === 'flights' ? 'global' : (bbox?.join(',') ?? 'all')}`,
    async () => {
      const result =
        id === 'earthquakes'
          ? await earthquakes()
          : id === 'natural'
            ? await natural()
            : id === 'disasters'
              ? await disasters()
              : id === 'wildfires'
                ? await wildfires()
                : id === 'conflict'
                  ? await conflict()
                  : id === 'flights'
                    ? await flights(bbox)
                    : id === 'news-events'
                      ? await newsObservations()
                      : await (async () => {
                          const [ee, eu] = await Promise.all([
                            estonianWarnings(),
                            europeanWarnings(),
                          ]);
                          return {
                            data: [...(ee.data ?? []), ...(eu.data ?? [])],
                            available: ee.available || eu.available,
                            updatedAt: [ee.updatedAt, eu.updatedAt].sort()[0]!,
                            stale: ee.stale || eu.stale,
                          };
                        })();
      const key = `v4:layer-persisted:${id}:all`,
        old = await db.apiCache.findUnique({ where: { key } });
      if (
        result.data &&
        (!result.stale || id === 'news-events') &&
        JSON.stringify(old?.payload) !== JSON.stringify({ updatedAt: result.updatedAt })
      ) {
        await saveObservations(id, result.data);
        await writeCache(key, { updatedAt: result.updatedAt }, 86400_000);
      }
    },
  );
}
export async function layerCollection(
  id: LayerId,
  input: { bbox?: BBox; from?: string; to?: string; limit?: number; zoom?: number },
) {
  await assertFeatureRule('layer.' + id);
  if (id === 'wildfires') await assertFeatureRule('integration.firms');
  if (id === 'flights') await assertFeatureRule('integration.opensky');
  if (id === 'ships') await assertFeatureRule('integration.ais');
  if (id === 'news-events') await assertFeatureRule('data.news');
  const range = timeRange(input);
  if (id === 'flights') flightBox(input.bbox);
  if (!input.to || +range.to > Date.now() - 300_000) await refreshLayer(id, input.bbox);
  const metadata = (await listLayers()).layers.find((layer) => layer.id === id)!;
  const live =
    (id === 'ships' || id === 'flights') && !input.from && !input.to ? trafficPositions(id) : null;
  const stored = live?.size
    ? null
    : await storedFeatures({
        layer: id,
        ...range,
        bbox: input.bbox,
        limit:
          input.zoom !== undefined && input.zoom < 5 ? 25000 : Math.min(input.limit ?? 5000, 5000),
        current: !input.from && !input.to,
      });
  const rendered = renderViewport(
      live?.size ? live.values() : (stored?.features ?? []),
      input.zoom ?? 5,
      input.bbox,
      input.limit ?? 5000,
    ),
    data = {
      ...stored,
      ...rendered,
      total: Math.max(stored?.total ?? 0, rendered.total),
      truncated: Boolean(stored?.truncated || rendered.truncated),
      limit: Math.min(input.limit ?? 5000, 5000),
      coverage: stored?.coverage ?? { earliest: null, latest: null },
    };
  const health = await sourceHealth(),
    states = health.filter((row) => metadata.sourceIds.includes(row.id)),
    projection = id === 'news-events' ? await projectionFreshness('events', null) : null;
  return {
    type: 'FeatureCollection' as const,
    ...data,
    layer: id,
    query: { bbox: input.bbox ?? null, from: range.from.toISOString(), to: range.to.toISOString() },
    available: metadata.available,
    attribution: metadata.attribution,
    unavailableReasons: metadata.unavailableReasons,
    updatedAt:
      projection?.updatedAt ??
      states.map((s) => s.lastSuccessAt ?? s.lastAttemptAt ?? new Date().toISOString()).sort()[0] ??
      new Date().toISOString(),
    stale:
      projection?.stale === true ||
      (data.features.length > 0 && !metadata.available) ||
      states.some(
        (s) => s.configured && s.lastError !== null && s.lastError !== 'KEY_NOT_CONFIGURED',
      ),
  };
}
export async function timelineSummary(input: {
  from?: string;
  to?: string;
  bucket?: 'hour' | 'day';
}) {
  const bucket = input.bucket ?? 'day',
    range = timeRange(input, bucket === 'hour' ? 31 : 366),
    size = bucket === 'hour' ? 3600_000 : 86400_000,
    rows = await db.geoEvent.findMany({
      where: {
        startedAt: { gte: range.from, lt: range.to },
        ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
      },
      select: { layer: true, startedAt: true },
    }),
    counts = new Map<number, Record<LayerId, number>>();
  for (const row of rows) {
    const time = Math.floor(+row.startedAt / size) * size,
      entry =
        counts.get(time) ??
        (Object.fromEntries(layerIds.map((id) => [id, 0])) as Record<LayerId, number>);
    if (layerIds.includes(row.layer as LayerId)) entry[row.layer as LayerId]++;
    counts.set(time, entry);
  }
  const buckets = [];
  for (let stamp = Math.floor(+range.from / size) * size; stamp < +range.to; stamp += size)
    buckets.push({
      from: new Date(Math.max(stamp, +range.from)).toISOString(),
      to: new Date(Math.min(stamp + size, +range.to)).toISOString(),
      counts: counts.get(stamp) ?? Object.fromEntries(layerIds.map((id) => [id, 0])),
    });
  const health = await sourceHealth();
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    bucket,
    buckets,
    available: true,
    updatedAt: new Date().toISOString(),
    stale: health.some((source) => source.configured && source.lastSuccessAt && source.lastError),
  };
}
