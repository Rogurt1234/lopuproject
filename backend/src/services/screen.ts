import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { requestContext } from '../lib/request-context.js';
import { jobContext } from '../lib/job-context.js';
import { calendarNow } from '../lib/time.js';
import { AppError } from '../lib/errors.js';
import { preferencesDocumentSchema, type PreferencesDocument } from '../api/preferences-types.js';
import {
  screenSchema,
  screenWeatherSchema,
  type ScreenData,
  type ScreenLayout,
} from '../api/screen-types.js';
import { screenSectionIds } from '../api/screen-stream-types.js';
import { getPreferences } from './preferences.js';
import { getNews } from './news.js';
import { getEvents } from './events.js';
import { getWeather } from './weather.js';
import { getElectricity } from './electricity.js';
import { electricityNowSummary } from './energy-data.js';
import { indexHeatmap } from './index-heatmaps.js';
import { marketQuotes } from './market-data.js';
import { euribor } from './signals/euribor.js';
import { macro } from './signals/macro.js';
import { commodities } from './signals/commodities.js';
import { batchDepartures } from './transport-live.js';
import { marketPolicyId } from './market-policy.js';
import { effectiveFeatures } from './flags/index.js';
import { publishStream } from './stream.js';
import { singleFlight } from './cache.js';
import { uiErrorText } from '../lib/localization.js';
import { invalidateReadSnapshots } from './read-snapshots.js';
import type { FeatureSubject } from '../api/feature-types.js';

type Entry = {
  ownerId: string;
  key: string;
  permissionScope: string;
  preferences: PreferencesDocument;
  displayName: string;
  subject: FeatureSubject;
  context: NonNullable<ReturnType<typeof requestContext.getStore>>;
  value: ScreenData;
  expiresAt: number;
  touchedAt: number;
  building?: Promise<void>;
  done?: () => void;
  hashes: Record<string, string>;
};
const entries = new Map<string, Entry>();
const shared = new Map<string, { expiresAt: number; value: Promise<unknown> }>();
const TTL = 15000,
  MAX_ENTRIES = 1000;
const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 24);
function partHash(value: unknown) {
  return createHash('sha256')
    .update(
      JSON.stringify(value, (key, child) =>
        [
          'generatedAt',
          'updatedAt',
          'now',
          'minutesUntil',
          'minutesUntilExpected',
          'leaveIn',
        ].includes(key)
          ? undefined
          : child,
      ),
    )
    .digest('hex');
}
export function invalidateScreenSnapshots(userId?: string) {
  for (const [key, value] of entries) if (!userId || value.ownerId === userId) entries.delete(key);
  if (!userId) shared.clear();
}
export function clearScreenSnapshots() {
  entries.clear();
  shared.clear();
}
async function common<T>(key: string, load: () => Promise<T>, ttl = 15000): Promise<T> {
  const scope =
    hash([false, marketPolicyId(), config.EURIBOR_REDISPLAY_APPROVED, null]) + ':' + key;
  const previous = shared.get(scope);
  if (previous && previous.expiresAt > Date.now()) return previous.value as Promise<T>;
  if (shared.size >= 200) shared.delete(shared.keys().next().value!);
  const value = load().catch((error) => {
    if (shared.get(scope)?.value === value) shared.delete(scope);
    throw error;
  });
  shared.set(scope, { expiresAt: Date.now() + ttl, value });
  return value;
}
function unavailable(code: 'UPSTREAM_UNAVAILABLE' | 'FEATURE_DISABLED' = 'UPSTREAM_UNAVAILABLE') {
  return {
    status: 'unavailable' as const,
    error: {
      code,
      message: uiErrorText(
        code,
        code === 'FEATURE_DISABLED'
          ? 'This section is disabled.'
          : 'No current snapshot is available for this section.',
        requestContext.getStore()?.locale ?? 'et',
      ),
    },
  };
}
const meta = (stale = false, updatedAt = calendarNow().toISO()!) => ({ updatedAt, stale });
const ok = <T>(data: T, stale = false) => ({
  status: stale ? ('stale' as const) : ('ok' as const),
  data,
});
async function header(preferences: PreferencesDocument, displayName: string) {
  const date = calendarNow().setZone(preferences.location.timezone).toISODate()!,
    [, month, day] = date.split('-').map(Number);
  const names = await common(
    'nameday:' + date,
    async () =>
      (await db.nameDay.findUnique({ where: { month_day: { month: month!, day: day! } } }))
        ?.names ?? [],
    300000,
  );
  return {
    date,
    displayName,
    city: preferences.city,
    language: preferences.language,
    namedays: z.array(z.string()).parse(names),
  };
}
function compactIndex(value: Awaited<ReturnType<typeof indexHeatmap>>) {
  const selected =
    value.index === 'sp500'
      ? new Set(
          value.sectors
            .flatMap((sector) => sector.symbols)
            .filter((symbol) =>
              value.top100Complete ? symbol.isTop100 : symbol.marketCap !== null,
            )
            .sort(
              (a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0) || a.symbol.localeCompare(b.symbol),
            )
            .slice(0, 100)
            .map((row) => row.symbol),
        )
      : null;
  return {
    ...value,
    selection:
      value.index !== 'sp500'
        ? ('all' as const)
        : value.top100Complete
          ? ('top100' as const)
          : ('largest-known-caps' as const),
    sectors: value.sectors.map((sector) => ({
      ...sector,
      symbols: selected
        ? sector.symbols.filter((symbol) => selected.has(symbol.symbol))
        : sector.symbols,
    })),
  };
}
async function build(entry: Entry) {
  const scopedCommon = <T>(key: string, load: () => Promise<T>, ttl = 15000) =>
    common(entry.permissionScope + ':' + key, load, ttl);
  const p = entry.preferences,
    flags = await effectiveFeatures(entry.subject),
    allowed = new Map(flags.flags.map((flag) => [flag.key, flag.available]));
  const enabled = (feature: string) =>
    allowed.get('data.' + feature) === true &&
    (!['news', 'weather', 'electricity', 'markets'].includes(feature) ||
      p.features.enabled.includes(feature as 'news' | 'weather' | 'electricity' | 'markets'));
  const section = async <T>(feature: string, load: () => Promise<T>) => {
    if (!enabled(feature)) return unavailable('FEATURE_DISABLED');
    try {
      const data = await load();
      return ok(data, Boolean(data && typeof data === 'object' && 'stale' in data && data.stale));
    } catch (error) {
      logger.warn(
        { section: feature, code: error instanceof AppError ? error.code : 'UPSTREAM_UNAVAILABLE' },
        'Screen section unavailable',
      );
      return unavailable();
    }
  };
  const eventData = () =>
    scopedCommon('events:' + p.language, async () => {
      const value = await getEvents({ limit: 10, language: p.language });
      return { ...value, events: value.events.map(({ articles: _, ...event }) => event) };
    });
  const values = await Promise.all([
    header(p, entry.displayName).then((value) => ok(value)),
    section('news', async () => {
      const [news, events] = await Promise.all([
        getNews({ limit: 11, sort: 'top' }, entry.ownerId, {
          cacheOnly: true,
          candidateLimit: 200,
          preferences: p,
        }),
        eventData().catch(() => ({ events: [], ...meta(true) })),
      ]);
      return {
        lead: news.items[0] ?? null,
        headlines: news.items.slice(1, 11),
        events: events.events.slice(0, 5),
        ...meta(news.stale || events.stale, news.updatedAt),
      };
    }),
    section('weather', () =>
      scopedCommon('weather:' + p.city.id + ':' + p.language, async () => {
        const { extras: _, ...weather } = await getWeather(p.city, p.language);
        return screenWeatherSchema.parse({
          ...weather,
          hourly: weather.hourly.slice(0, 24),
          daily: weather.daily.slice(0, 7),
        });
      }),
    ),
    section('electricity', () =>
      scopedCommon('electricity:' + hash(p.energy), async () => {
        const { paysForElectricity: _, ...settings } = p.energy;
        const [summary, prices] = await Promise.all([
          electricityNowSummary(entry.ownerId, settings),
          getElectricity('today', entry.ownerId, settings),
        ]);
        return {
          summary,
          prices: prices.prices.slice(0, 100),
          ...meta(summary.stale || prices.stale, prices.updatedAt),
        };
      }),
    ),
    section('markets', () =>
      scopedCommon('heatmaps:' + p.language, async () => {
        const items = await Promise.all(
          (['sp500', 'eurostoxx50', 'omxt'] as const).map((index) =>
            indexHeatmap(index, p.language).then(compactIndex),
          ),
        );
        if (items.every((item) => !item.available))
          throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'No index quote snapshot is available.');
        return {
          items,
          ...meta(
            items.some((item) => item.stale || !item.available),
            items.map((item) => item.updatedAt).sort()[0],
          ),
        };
      }),
    ),
    section('markets', () =>
      scopedCommon('watchlist:' + hash(p.watchlist), async () => {
        const value = await marketQuotes(p.watchlist);
        return {
          ...value,
          missingSymbols: p.watchlist.filter(
            (symbol) => !value.quotes.some((quote) => quote.symbol === symbol),
          ),
        };
      }),
    ),
    section('signals', async () => {
      const [rate, m, c] = await Promise.allSettled([
        euribor(entry.ownerId),
        scopedCommon('macro:ee', () => macro('ee'), 60000),
        scopedCommon('commodities', commodities, 60000),
      ]);
      const fixing = rate.status === 'fulfilled' ? rate.value : null,
        mac = m.status === 'fulfilled' ? m.value : null,
        com = c.status === 'fulfilled' ? c.value : null;
      if (!fixing?.available && !mac?.available && !com?.available)
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'No signal observation is available.');
      return {
        euribor: fixing
          ? { ...fixing, rates: fixing.rates.map(({ history: _, ...row }) => row) }
          : null,
        macro: (mac?.indicators ?? []).map(({ id, name_et, name_en, latest }) => ({
          id,
          name_et,
          name_en,
          latest,
        })),
        commodities: (com?.items ?? []).map(
          ({ id, name_et, name_en, priceEur, eurUnit, changePct, observedAt, whyItMatters }) => ({
            id,
            name_et,
            name_en,
            priceEur,
            eurUnit,
            changePct,
            observedAt,
            whyItMatters,
          }),
        ),
        ...meta(
          rate.status === 'rejected' ||
            m.status === 'rejected' ||
            c.status === 'rejected' ||
            Boolean(fixing?.stale || mac?.stale || com?.stale),
        ),
      };
    }),
    section('transport', async () => {
      const ids = p.transport.favouriteStops.slice(0, 5);
      if (!ids.length)
        return {
          stops: [],
          available: true,
          reason: null,
          source: 'Hommik saved stops',
          sourceUrl: config.PUBLIC_APP_URL,
          attribution: 'Hommik; originating transport operators for any displayed departures',
          ...meta(),
        };
      const value = await batchDepartures(ids, entry.ownerId);
      return {
        ...value,
        stops: value.stops.map((stop) => ({ ...stop, departures: stop.departures.slice(0, 3) })),
      };
    }),
    section('news', async () => {
      const value = await eventData();
      return { events: value.events.slice(0, 10), ...meta(value.stale, value.updatedAt) };
    }),
    db.notification
      .count({ where: { userId: entry.ownerId, readAt: null } })
      .then((unreadCount) => ok({ unreadCount })),
  ]);
  const sections = Object.fromEntries(screenSectionIds.map((id, index) => [id, values[index]]));
  const now = calendarNow().toISO()!,
    value = screenSchema.parse({
      layout: 'desktop',
      generatedAt: now,
      refreshAfterSeconds: 15,
      sections,
      ...meta(
        values.some((value) => value.status !== 'ok'),
        now,
      ),
    });
  if (entries.get(entry.key) !== entry) return;
  const changed = screenSectionIds.filter(
    (id) => entry.hashes[id] !== partHash(value.sections[id]),
  );
  entry.value = value;
  entry.expiresAt = Date.now() + TTL;
  entry.hashes = Object.fromEntries(
    screenSectionIds.map((id) => [id, partHash(value.sections[id])]),
  );
  invalidateReadSnapshots(entry.ownerId);
  if (changed.length)
    await publishStream(
      'screen.updated',
      { sectionIds: changed, updatedAt: now, stale: value.stale },
      undefined,
      'real',
      entry.ownerId,
    );
}
let builders = 0;
const queue: Entry[] = [];
function startBuild(entry: Entry): Promise<void> {
  if (entry.building) return entry.building;
  let resolve!: () => void;
  entry.building = new Promise<void>((done) => {
    resolve = done;
  });
  entry.done = resolve;
  queue.push(entry);
  const pump = () => {
    while (builders < 2 && queue.length) {
      const next = queue.shift()!;
      if (entries.get(next.key) !== next) {
        next.building = undefined;
        next.done?.();
        next.done = undefined;
        continue;
      }
      builders++;
      void jobContext
        .run({ name: 'screen-snapshot' }, () => requestContext.run(next.context, () => build(next)))
        .catch((error) =>
          logger.warn(
            { code: error instanceof AppError ? error.code : 'UPSTREAM_UNAVAILABLE' },
            'Screen snapshot refresh failed',
          ),
        )
        .finally(() => {
          next.building = undefined;
          next.done?.();
          next.done = undefined;
          builders--;
          pump();
        });
    }
  };
  pump();
  return entry.building;
}
export async function refreshScreenSnapshots() {
  const work: Promise<void>[] = [];
  for (const [key, entry] of entries) {
    if (entry.touchedAt < Date.now() - 15 * 60000) {
      entries.delete(key);
      continue;
    }
    if (entry.expiresAt <= Date.now()) work.push(startBuild(entry));
  }
  await Promise.all(work);
}
export async function getScreen(
  ownerId: string,
  layout: ScreenLayout,
  options: {
    revision?: number;
    preferences?: unknown;
    displayName?: string;
    deviceId?: string;
    generation?: number;
  } = {},
): Promise<ScreenData> {
  const subject = { userId: ownerId, ...(options.deviceId ? { deviceId: options.deviceId } : {}) };
  const flags = await effectiveFeatures(subject),
    flagScope = hash(flags.flags.map((flag) => [flag.key, flag.available, flag.revision]));
  const revision =
    options.revision ??
    (await db.preferences.findUnique({ where: { userId: ownerId }, select: { revision: true } }))
      ?.revision ??
    0;
  const key = hash([
    ownerId,
    options.deviceId,
    options.generation,
    options.displayName,
    revision,
    flagScope,
    marketPolicyId(),
    false,
    config.EURIBOR_REDISPLAY_APPROVED,
    null,
  ]);
  let entry = entries.get(key);
  if (!entry) {
    entry = await singleFlight('screen-create:' + key, async () => {
      const existing = entries.get(key);
      if (existing) return existing;
      const parsed = preferencesDocumentSchema.safeParse(options.preferences),
        preferences = parsed.success ? parsed.data : await getPreferences(ownerId);
      const user =
        options.displayName === undefined
          ? await db.user.findUniqueOrThrow({
              where: { id: ownerId },
              select: { displayName: true },
            })
          : null;
      const context = requestContext.getStore(),
        now = calendarNow().toISO()!;
      const value = screenSchema.parse({
        layout,
        generatedAt: now,
        refreshAfterSeconds: 15,
        sections: {
          ...Object.fromEntries(screenSectionIds.map((id) => [id, unavailable()])),
          header: ok(await header(preferences, options.displayName ?? user!.displayName)),
        },
        ...meta(true, now),
      });
      if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);
      const created: Entry = {
        ownerId,
        key,
        permissionScope: flagScope,
        preferences,
        displayName: options.displayName ?? user!.displayName,
        subject,
        context: {
          requestId: context?.requestId ?? randomUUID(),
          featureSubject: subject,
          locale: context?.locale,
          calendar: context?.calendar,
        },
        value,
        expiresAt: 0,
        touchedAt: Date.now(),
        hashes: {},
      };
      entries.set(key, created);
      return created;
    });
  }
  entry.touchedAt = Date.now();
  if (entry.expiresAt <= Date.now()) void startBuild(entry);
  const stale = entry.expiresAt <= Date.now();
  return {
    ...entry.value,
    layout,
    stale: stale || entry.value.stale,
    ...(stale
      ? {
          sections: Object.fromEntries(
            Object.entries(entry.value.sections).map(([id, value]) => [
              id,
              value.status === 'ok' ? { ...value, status: 'stale' } : value,
            ]),
          ) as ScreenData['sections'],
        }
      : {}),
  };
}
