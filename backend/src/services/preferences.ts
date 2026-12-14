import { localizedCity } from '../lib/localization.js';
import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { DEFAULT_LAYOUT } from '../db/seed.js';
import { preferencesSchema } from '../validation.js';
import { preferencesDocumentSchema, type PreferencesDocument } from '../api/preferences-types.js';
import { defaultEnergy, energySettingsSchema } from '../api/energy-types.js';
import { validateEnergy } from './energy.js';
import { AppError } from '../lib/errors.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
export function deepMerge(base: unknown, patch: unknown): unknown {
  if (
    !base ||
    !patch ||
    Array.isArray(base) ||
    Array.isArray(patch) ||
    typeof base !== 'object' ||
    typeof patch !== 'object'
  )
    return patch;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (['__proto__', 'constructor', 'prototype'].includes(k))
      throw new AppError(400, 'INVALID_PREFERENCES', 'Invalid key.');
    out[k] = k in out ? deepMerge(out[k], v) : v;
  }
  return out;
}
export async function defaultPreferences(): Promise<PreferencesDocument> {
  const city = await db.city.findUniqueOrThrow({ where: { id: 'tallinn' } }),
    sources = (
      await db.newsSource.findMany({ where: { active: true }, orderBy: { id: 'asc' } })
    ).map((s) => s.id);
  return preferencesDocumentSchema.parse({
    version: 6,
    location: {
      cityId: city.id,
      lat: city.lat,
      lon: city.lon,
      timezone: 'Europe/Tallinn',
      useGeolocation: false,
    },
    features: { enabled: DEFAULT_LAYOUT, hidden: [] },
    news: {
      regionBalance: 50,
      categories: [],
      sources,
      languages: ['et', 'en'],
      mutedKeywords: [],
      mutedSources: [],
      mutedCategories: [],
    },
    energy: { ...defaultEnergy, paysForElectricity: true },
    markets: {
      watchlist: [],
      presets: [],
      showCrypto: false,
      showCommodities: false,
      baseCurrency: 'EUR',
    },
    map: {
      layers: ['news-events', 'earthquakes', 'natural'],
      regionsOfInterest: ['baltic'],
      defaultView: { bbox: [9, 53, 32, 66], zoom: 4 },
    },
    transport: { favouriteStops: [] },
    notifications: {
      emailEnabled: false,
      electricityBelowCents: null,
      electricityAboveCents: null,
      breakingMinImportance: null,
      quietHours: { from: '23:00', to: '07:00' },
      digest: { enabled: false, time: '07:00', channel: 'in-app' },
    },
    display: {
      language: 'et',
      theme: 'system',
      density: 'comfortable',
      reducedMotion: 'system',
      narrationVoice: null,
    },
    city,
    sources,
    topics: [],
    watchlist: [],
    layout: DEFAULT_LAYOUT,
    language: 'et',
    readingHistoryEnabled: true,
    digestEmailEnabled: false,
  });
}
export async function normalizePreferences(
  base: PreferencesDocument,
  patch: Record<string, unknown>,
  allowIncompleteEnergy = false,
): Promise<PreferencesDocument> {
  const converted = { ...patch };
  if (
    patch.location &&
    typeof patch.location === 'object' &&
    !Array.isArray(patch.location) &&
    'addressStorageConsent' in patch.location &&
    patch.location.addressStorageConsent === false
  )
    converted.location = { ...patch.location, homeAddress: null };
  if (typeof patch.digestEmailEnabled === 'boolean')
    converted.notifications = deepMerge(
      converted.notifications ?? {},
      patch.digestEmailEnabled
        ? { digest: { enabled: true, channel: 'email' } }
        : base.notifications.digest.channel === 'email'
          ? { digest: { enabled: false } }
          : {},
    );
  if (patch.city) {
    const c = preferencesSchema.shape.city.parse(patch.city);
    converted.location = {
      ...base.location,
      ...(converted.location &&
      typeof converted.location === 'object' &&
      !Array.isArray(converted.location)
        ? converted.location
        : {}),
      cityId: c.id,
      lat: c.lat,
      lon: c.lon,
      useGeolocation: false,
    };
  }
  if (patch.sources) converted.news = deepMerge(converted.news ?? {}, { sources: patch.sources });
  if (patch.topics) converted.news = deepMerge(converted.news ?? {}, { categories: patch.topics });
  if (patch.watchlist)
    converted.markets = deepMerge(converted.markets ?? {}, { watchlist: patch.watchlist });
  if (patch.layout)
    converted.features = deepMerge(converted.features ?? {}, { enabled: patch.layout });
  if (patch.language)
    converted.display = deepMerge(converted.display ?? {}, { language: patch.language });
  const merged = preferencesDocumentSchema.parse(deepMerge(base, converted));
  const city = await db.city.findUnique({ where: { id: merged.location.cityId } });
  if (!city) throw new AppError(400, 'INVALID_CITY', 'Choose a supported city.');
  if (patch.city) {
    const c = preferencesSchema.shape.city.parse(patch.city);
    if (c.name !== city.name || c.lat !== city.lat || c.lon !== city.lon)
      throw new AppError(400, 'INVALID_CITY', 'Choose a canonical city.');
  }
  if (!merged.location.useGeolocation) {
    merged.location.lat = city.lat;
    merged.location.lon = city.lon;
  }
  const count = await db.newsSource.count({
    where: { id: { in: merged.news.sources }, active: true },
  });
  if (count !== merged.news.sources.length)
    throw new AppError(400, 'INVALID_SOURCE', 'Choose active news sources.');
  if (
    patch.transport &&
    (await db.transportStop.count({ where: { id: { in: merged.transport.favouriteStops } } })) !==
      merged.transport.favouriteStops.length
  )
    throw new AppError(404, 'STOP_NOT_FOUND', 'Choose known transport stops.');
  if (converted.energy)
    await validateEnergy(
      energySettingsSchema.parse((({ paysForElectricity: _, ...e }) => e)(merged.energy)),
      new Date(),
      allowIncompleteEnergy,
    );
  merged.city = city;
  merged.sources = merged.news.sources;
  merged.topics = merged.news.categories.flatMap((t) => {
    const parsed = preferencesSchema.shape.topics.element.safeParse(t);
    return parsed.success ? [parsed.data] : [];
  });
  merged.watchlist = merged.markets.watchlist;
  merged.layout = merged.features.enabled;
  merged.language = merged.display.language;
  merged.digestEmailEnabled =
    merged.notifications.digest.enabled && merged.notifications.digest.channel === 'email';
  merged.city = localizedCity(city, merged.language);
  return preferencesDocumentSchema.parse(merged);
}
export async function getPreferences(
  userId?: string,
  client: Pick<Prisma.TransactionClient, 'preferences'> = db,
  prepared?: PreferencesDocument,
): Promise<PreferencesDocument> {
  const base = prepared ? structuredClone(prepared) : await defaultPreferences(),
    row = userId
      ? await client.preferences.findUnique({ where: { userId }, include: { city: true } })
      : null;
  if (!row) return base;
  const legacy = preferencesSchema.parse({
    city: row.city,
    sources: row.sources,
    topics: row.topics,
    watchlist: row.watchlist,
    layout: row.layout,
    language: row.language,
    readingHistoryEnabled: row.readingHistoryEnabled,
    digestEmailEnabled: row.digestEmailEnabled,
  });
  const merged = row.document
    ? preferencesDocumentSchema.parse(deepMerge(base, row.document))
    : prepared
      ? base
      : await normalizePreferences(base, legacy);
  merged.energy = {
    ...energySettingsSchema.parse(row.energy ?? defaultEnergy),
    paysForElectricity: merged.energy.paysForElectricity,
  };
  merged.city = localizedCity(row.city, merged.language);
  return merged;
}
export async function persistPreferences(userId: string, document: PreferencesDocument) {
  await databaseWrite(() =>
    db.$transaction((tx) => persistPreferencesTransaction(tx, userId, document)),
  );
  await invalidateDeviceFeeds('preferences', userId);
  return document;
}
export async function persistPreferencesTransaction(
  tx: Prisma.TransactionClient,
  userId: string,
  document: PreferencesDocument,
) {
  const { paysForElectricity: _, ...energy } = document.energy;
  const data = {
    cityId: document.city.id,
    sources: document.sources,
    topics: document.topics,
    watchlist: document.watchlist,
    layout: document.layout,
    language: document.language,
    readingHistoryEnabled: document.readingHistoryEnabled,
    digestEmailEnabled: document.digestEmailEnabled,
    energy,
    document: document as Prisma.InputJsonValue,
  };
  await tx.preferences.upsert({
    where: { userId },
    create: { userId, ...data },
    update: { ...data, revision: { increment: 1 } },
  });
  await applyPreferenceEffects(tx, userId, document);
  await tx.emailPreference.updateMany({
    where: { userId },
    data: { alerts: document.notifications.emailEnabled, digest: document.digestEmailEnabled },
  });
  await tx.pushDelivery.updateMany({
    where: { notification: { userId }, status: 'queued', deferredForQuiet: true },
    data: { nextAttemptAt: new Date() },
  });
}
const preferenceWrites = new Map<string, Promise<unknown>>();
export async function updatePreferences(userId: string, patch: Record<string, unknown>) {
  const operation = (preferenceWrites.get(userId) ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () =>
      persistPreferences(userId, await normalizePreferences(await getPreferences(userId), patch)),
    );
  preferenceWrites.set(userId, operation);
  try {
    return await operation;
  } finally {
    if (preferenceWrites.get(userId) === operation) preferenceWrites.delete(userId);
  }
}

export async function applyPreferenceEffects(
  tx: Prisma.TransactionClient,
  userId: string,
  document: PreferencesDocument,
) {
  await tx.favoriteStop.deleteMany({
    where: { userId, stopId: { notIn: document.transport.favouriteStops } },
  });
  for (const stopId of document.transport.favouriteStops)
    await tx.favoriteStop.upsert({
      where: { userId_stopId: { userId, stopId } },
      create: { userId, stopId },
      update: {},
    });
  if (!document.readingHistoryEnabled) await tx.readingHistory.deleteMany({ where: { userId } });
  await tx.newsRanking.deleteMany({ where: { userId } });
  const managed = [
    [
      'electricity-below',
      document.notifications.electricityBelowCents,
      'price',
      {
        kind: 'electricity',
        direction: 'below',
        threshold: document.notifications.electricityBelowCents,
      },
    ],
    [
      'electricity-above',
      document.notifications.electricityAboveCents,
      'price',
      {
        kind: 'electricity',
        direction: 'above',
        threshold: document.notifications.electricityAboveCents,
      },
    ],
    ['breaking', document.notifications.breakingMinImportance, 'layer', { layer: 'news-events' }],
  ] as const;
  for (const [name, value, type, params] of managed) {
    const id = `managed:${userId}:${name}`;
    if (value === null) {
      await tx.alertRule.deleteMany({ where: { id, userId } });
      continue;
    }
    const old = await tx.alertRule.findUnique({ where: { id } });
    await tx.alertRule.upsert({
      where: { id },
      create: { id, userId, type, params, minSeverity: name === 'breaking' ? value : 0 },
      update: { type, params, minSeverity: name === 'breaking' ? value : 0, enabled: true },
    });
    if (old && JSON.stringify(old.params) !== JSON.stringify(params))
      await tx.alertRuleMatch.deleteMany({ where: { ruleId: id } });
  }
}
