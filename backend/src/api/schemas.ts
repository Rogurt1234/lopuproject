import { createContractMiddleware } from './contract.js';
import { configureInputSchemas } from './conventions/inputs.js';
import { configureAggregateSchemas } from './conventions/sections.js';
import { configurePreviewSchemas } from './conventions/preview.js';
import { configureCatalogueSamples } from './conventions/catalogue-samples.js';
import { configureEmbeddedSchemas } from './conventions/embedded.js';
import { errorResponseSchema } from './error-types.js';
export { errorResponseSchema } from './error-types.js';
import { sectionSchema } from './availability.js';
import { basemapEndpoints } from './basemap.js';
import { adminEndpoints } from './v11-admin.js';
import { effectiveFlagEndpoints } from './v12-flags.js';
import { capabilityEndpoints } from './capability-endpoints.js';
import { settingsCatalogueSchema, settingsCatalogueQuerySchema } from './settings-schema-types.js';
import { activityPageSchema, activityQuerySchema } from './activity-types.js';
import { i18nBundleSchema, i18nParamsSchema } from './i18n-types.js';
import { imageEndpoints } from './image-endpoints.js';
import { clientErrorEndpoints } from './client-error-endpoints.js';
import { finalisationEndpoints } from './finalisation-endpoints.js';
import { transportEndpoints } from './transport-endpoints.js';
import { dataFinalisationEndpoints } from './data-finalisation-endpoints.js';
import { screenEndpoints } from './screen-endpoints.js';
import {
  departuresQuerySchema,
  transportDeparturesSchema,
  legacyDeparturesSchema,
  favouriteStopSchema,
  stopFiltersSchema,
} from './transport-types.js';
import {
  unifiedSearchSchema,
  searchSourceSchema,
  searchQuerySchema,
} from './search-result-types.js';
import { qualityEndpoints } from './v13-quality.js';
import { feedbackEndpoints } from './v14-feedback.js';
import { analyticsEndpoints } from './v15-analytics.js';
import { emailEndpoints } from './v16-email.js';
import { pushEndpoints } from './v17-push.js';
import { experimentEndpoints } from './v18-experiments.js';
import { releaseEndpoints } from './v19-releases.js';
import { translationEndpoints } from './v20-translations.js';
import { narrationEndpoints } from './v21-narration.js';
import { coverageEndpoints } from './v22-coverage.js';
import { storySummaryEndpoints } from './v23-summary.js';
import { officialSourceEndpoints } from './v24-official.js';
import { classifierEndpoints } from './v25-classifiers.js';
import { pushSubscriptionInputSchema } from './push-types.js';
import { createOpenApiDocument } from './openapi.js';
import { articleSchema } from './article.js';
import { v3Endpoints, eventSchema, streamSchemas } from './v3-schemas.js';
import { configureSceneSchemas, newsSceneDataSchema } from './device-types.js';
import { v4Endpoints } from './v4-schemas.js';
import { v5Endpoints } from './v5-schemas.js';
import { v6Endpoints } from './v6-schemas.js';
import { v7Endpoints } from './v7-schemas.js';
import { phoneSetupEndpoints } from './phone-setup.js';
import { remoteEndpoints } from './remote-display.js';
import { displayCommandEndpoints } from './display-commands.js';
import { clockEndpoints } from './clock.js';
import { v8Operations } from './v8-operations.js';
import { homeEndpoints } from './v8-home.js';
import { householdEndpoints } from './v8-household.js';
import { forecastEndpoints } from './v9-schemas.js';
import { dailyEndpoints } from './daily-types.js';
import { forecastSummarySchema } from './forecast-types.js';
import { agendaSchema } from './calendar-types.js';
import { managedCalendarEndpoints } from './managed-calendars.js';
import { stopPickerEndpoints } from './stop-picker.js';
import { draftTokenSchema, registrationDraftEndpoints } from './registration-drafts.js';
import { displaySceneEndpoints } from './display-scenes.js';
import { storageEndpoints } from './storage.js';
import {
  searchGroup,
  searchInstrumentSchema,
  searchCountrySchema,
  searchStopSchema,
} from './search-types.js';
import { stopIdSchema } from '../services/transport.js';
import {
  userSchema,
  preferencesDocumentSchema,
  preferencesPatchSchema,
} from './preferences-types.js';
import { strongPassword } from '../services/account-security.js';
import {
  finalSlotSchema,
  finalWindowSchema,
  energySettingsSchema,
  fixedCostsSchema,
  breakdownSchema,
} from './energy-types.js';
import { notificationSchema, sourceHealthSchema } from './v4-types.js';
import { z } from 'zod';
import { panelSchema, topicSchema, categorySchema } from '../validation.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const timestamp = z.iso.datetime({ offset: true }),
  date = z.iso.date(),
  number = z.number(),
  text = z.string(),
  nullableNumber = number.nullable();
const meta = { updatedAt: timestamp, stale: z.boolean() };
const city = object({ id: text, name: text, lat: number, lon: number });
const region = z.enum(['ee', 'world']),
  category = categorySchema;
const panels = z.array(panelSchema);
const user = userSchema;
const article = articleSchema;

const averages = {
  avgPriceEurMwh: number,
  avgPriceCentsKwh: number,
  avgPriceCentsKwhWithVat: number,
};
const window = object({
  hours: number,
  from: timestamp,
  to: timestamp,
  avgPrice: number,
  ...averages,
  avgFinalCentsKwh: number.optional(),
  avgBreakdown: breakdownSchema.optional(),
});
const quote = object({
  symbol: text,
  name: text,
  exchange: text,
  price: number,
  currency: text,
  change: number,
  changePct: number,
  sparkline: z.array(number),
});
const instrument = object({
  symbol: text,
  name: text,
  exchange: text,
  currency: text,
  kind: z.enum(['stock', 'etf', 'index', 'crypto', 'commodity']),
  providerSymbol: text,
  active: z.boolean(),
});
const candle = object({
  time: timestamp,
  open: number,
  high: number,
  low: number,
  close: number,
  volume: nullableNumber,
});
const air = object({
  pm25: nullableNumber,
  pm10: nullableNumber,
  europeanAqi: nullableNumber,
  alderPollen: nullableNumber,
  birchPollen: nullableNumber,
  grassPollen: nullableNumber,
  available: z.boolean(),
  stale: z.boolean(),
});
const warning = object({
  id: text,
  title: text,
  description: text,
  from: timestamp.nullable(),
  to: timestamp.nullable(),
  severity: text,
});
const extras = object({
  airQuality: air,
  sun: object({
    sunrise: timestamp,
    sunset: timestamp,
    dayLengthMinutes: number,
    uvIndexMax: nullableNumber,
  }),
  warnings: z.array(warning),
  warningsAvailable: z.boolean(),
  stale: z.boolean(),
});
const conditions = object({
  tempC: number,
  feelsLikeC: number,
  windMs: number,
  windDir: number,
  precipMm: number,
  code: number,
  description: text,
});
const weather = object({
  city,
  current: conditions,
  hourly: z.array(object({ time: timestamp, tempC: number, precipProb: number, code: number })),
  daily: z.array(
    object({
      date,
      minC: number,
      maxC: number,
      precipMm: number,
      code: number,
      sunrise: timestamp,
      sunset: timestamp,
    }),
  ),
  extras,
  ...meta,
});
const story = object({
  id: text,
  title: text,
  lead: article,
  articles: z.array(article),
  outletCount: number,
  updatedAt: timestamp,
});
const preferences = preferencesDocumentSchema;
const stop = object({ id: text, name: text, lat: number, lon: number, code: text.nullable() });
const holiday = object({ date, name: text, nameEn: text });
const alert = object({
  id: text,
  thresholdCentsKwhWithVat: number,
  enabled: z.boolean(),
  createdAt: timestamp,
});
const notification = notificationSchema;
export const healthSchema = object({
  jobs: z.array(object({ name: text, lastSuccessfulAt: timestamp.nullable() })),
  forecast: object({
    configured: z.boolean(),
    available: z.boolean(),
    lastError: text.nullable(),
    checkedAt: timestamp,
  }),
  integrations: z.array(object({ id: text, enabled: z.boolean(), missing: z.array(text) })),
  readiness: object({
    ready: z.boolean(),
    draining: z.boolean(),
    reason: text,
    checkedAt: timestamp.nullable(),
  }),
  dataSources: z.array(sourceHealthSchema),
  mode: z.literal('real'),
  jobsEnabled: z.boolean(),
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['ok', 'error']),
  upstreams: z.array(
    object({
      name: text,
      status: z.enum(['ok', 'stale', 'unknown']),
      lastSuccessAt: timestamp.nullable(),
    }),
  ),
  lastSuccessfulJobAt: timestamp.nullable(),
});
const holdingInput = object({
  symbol: text.min(1),
  quantity: number.positive().max(1e12),
  buyPrice: number.nonnegative().max(1e12),
  currency: z.enum(['EUR', 'USD', 'GBP', 'SEK', 'NOK', 'PLN']),
  boughtAt: date,
});
const holding = holdingInput.extend({ id: text });
const valuedHolding = holding.extend({
  currentPrice: nullableNumber,
  currentValueEur: nullableNumber,
  costEur: nullableNumber,
  profitLossEur: nullableNumber,
  profitLossPct: nullableNumber,
  allocationPct: nullableNumber,
});
const stat = object({
  avgPriceEurMwh: number,
  minPriceEurMwh: number,
  maxPriceEurMwh: number,
  avgPriceCentsKwhWithVat: number,
  slotCount: number,
  coveragePct: number,
});
const costWindow = object({
  from: timestamp,
  to: timestamp,
  avgPriceEurMwh: number,
  avgPriceCentsKwhWithVat: number,
  costEur: number,
  costEurWithVat: number,
});
export const digestContentSchema = object({
  schemaVersion: z.literal(10),
  language: z.enum(['et', 'en']),
  text,
  stories: z.array(story),
  weather: weather.nullable(),
  electricity: window.nullable(),
  forecast: forecastSummarySchema.nullable(),
  agenda: agendaSchema.nullable(),
  portfolioChangeEur: nullableNumber,
  unavailable: z.array(text),
});
export type DigestContent = z.infer<typeof digestContentSchema>;
export type Endpoint = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  response?: z.ZodType;
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
  headers?: z.ZodType;
  status?: number;
  auth?: boolean;
  admin?: boolean;
  stream?: boolean;
  binary?:
    | 'audio/wav'
    | 'image/png'
    | 'image/webp'
    | 'application/vnd.pmtiles'
    | 'application/vnd.mapbox-vector-tile';
  binaryAlternatives?: string[];
};
const empty = object({}),
  limit = z.coerce.number().int().min(1).max(100).optional(),
  day = z.enum(['today', 'tomorrow']).optional();
export const endpoints: Endpoint[] = [
  ...dataFinalisationEndpoints,
  ...screenEndpoints,
  ...transportEndpoints,
  ...finalisationEndpoints,
  ...clientErrorEndpoints,
  ...imageEndpoints,
  ...capabilityEndpoints,
  {
    method: 'get',
    path: '/i18n/:lang',
    params: i18nParamsSchema,
    query: empty,
    response: i18nBundleSchema,
  },
  {
    method: 'get',
    path: '/me/activity',
    auth: true,
    query: activityQuerySchema,
    response: activityPageSchema,
  },
  {
    method: 'get',
    path: '/settings/schema',
    query: settingsCatalogueQuerySchema,
    response: settingsCatalogueSchema,
  },
  ...effectiveFlagEndpoints,
  ...qualityEndpoints,
  ...feedbackEndpoints,
  ...analyticsEndpoints,
  ...emailEndpoints,
  ...pushEndpoints,
  ...experimentEndpoints,
  ...releaseEndpoints,
  ...translationEndpoints,
  ...narrationEndpoints,
  ...coverageEndpoints,
  ...storySummaryEndpoints,
  ...officialSourceEndpoints,
  ...classifierEndpoints,
  ...adminEndpoints,
  ...basemapEndpoints,
  ...dailyEndpoints,
  ...forecastEndpoints,
  ...homeEndpoints,
  ...householdEndpoints,
  ...v8Operations,
  ...phoneSetupEndpoints,
  ...remoteEndpoints,
  ...displayCommandEndpoints,
  ...clockEndpoints,
  ...managedCalendarEndpoints,
  ...stopPickerEndpoints,
  ...registrationDraftEndpoints,
  ...displaySceneEndpoints,
  ...storageEndpoints,
  ...v7Endpoints,
  ...v6Endpoints,
  ...v5Endpoints,
  ...v4Endpoints,
  ...v3Endpoints,
  {
    method: 'get',
    path: '/admin/feeds',
    auth: true,
    admin: true,
    response: object({
      feeds: z.array(
        object({
          id: text,
          name: text,
          feedUrl: text,
          active: z.boolean(),
          language: z.string().regex(/^[a-z]{2,3}$/),
          region,
          category,
          lastAttemptAt: timestamp.nullable(),
          lastSuccessAt: timestamp.nullable(),
          lastError: text.nullable(),
          lastErrorAt: timestamp.nullable(),
          newArticles24h: number,
          newestArticleAt: timestamp.nullable(),
          upstreamNewestAt: timestamp.nullable(),
          lagging: z.boolean(),
        }),
      ),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/me/news-filters',
    auth: true,
    response: object({
      filters: z.array(
        object({
          id: text,
          kind: z.enum(['source', 'category', 'keyword']),
          value: text,
          createdAt: timestamp,
        }),
      ),
    }),
  },
  {
    method: 'post',
    path: '/me/news-filters',
    auth: true,
    status: 201,
    body: object({
      kind: z.enum(['source', 'category', 'keyword']),
      value: text.trim().min(2).max(100),
    }),
    response: object({
      filter: object({
        id: text,
        kind: z.enum(['source', 'category', 'keyword']),
        value: text,
        createdAt: timestamp,
      }),
    }),
  },
  { method: 'delete', path: '/me/news-filters/:id', auth: true, status: 204 },
  {
    method: 'get',
    path: '/dashboard',
    response: object({
      layout: panels,
      city,
      sources: z.array(text),
      watchlist: z.array(text),
      sections: object({
        news: sectionSchema,
        weather: sectionSchema,
        electricity: sectionSchema,
        markets: sectionSchema,
        currency: sectionSchema,
        nameday: sectionSchema,
      }),
      ...meta,
    }),
  },
  { method: 'get', path: '/health', response: healthSchema },
  {
    method: 'get',
    path: '/news',
    query: object({
      source: text.optional(),
      topic: topicSchema.optional(),
      sort: z.enum(['top', 'latest']).optional(),
      region: region.optional(),
      category: category.optional(),
      cursor: text.optional(),
      limit,
    }),
    response: object({ items: z.array(article), nextCursor: text.nullable(), ...meta }),
  },
  {
    method: 'get',
    path: '/news/sources',
    response: object({
      sources: z.array(
        object({
          id: text,
          name: text,
          language: text.regex(/^[a-z]{2,3}$/),
          region,
          category,
          official: z.literal(true).optional(),
        }),
      ),
    }),
  },
  {
    method: 'get',
    path: '/news/stories',
    query: object({ limit, region: region.optional() }),
    response: object({ stories: z.array(story), ...meta }),
  },
  {
    method: 'get',
    path: '/news/trending',
    response: object({
      topics: z.array(
        object({ keyword: text, count: number, baselineDaily: number, growthPct: number }),
      ),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/search',
    query: searchQuerySchema,
    response: object({
      items: z.array(article),
      total: number,
      query: text,
      language: z.enum(['et', 'en']),
      groups: object({
        articles: searchGroup(article),
        stocks: searchGroup(searchInstrumentSchema),
        countries: searchGroup(searchCountrySchema),
        stops: searchGroup(searchStopSchema),
      }),
      results: unifiedSearchSchema,
      source: searchSourceSchema,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/weather',
    query: object({ city: text.optional(), language: z.enum(['et', 'en']).optional() }),
    response: weather,
  },
  {
    method: 'get',
    path: '/weather/compare',
    query: object({
      cities: text.min(1).max(260),
      language: z.enum(['et', 'en']).optional(),
    }),
    response: object({
      cities: z.array(
        object({
          city,
          current: conditions.nullable(),
          extras: extras.nullable(),
          error: text.nullable(),
        }),
      ),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/cities',
    query: object({ language: z.enum(['et', 'en']).optional() }),
    response: object({ cities: z.array(city) }),
  },
  {
    method: 'get',
    path: '/electricity',
    query: object({ day }),
    response: object({
      area: z.literal('ee'),
      unit: z.literal('EUR/MWh'),
      resolutionMinutes: z.union([z.literal(15), z.literal(60)]),
      vatRate: number,
      current: finalSlotSchema.nullable(),
      prices: z.array(finalSlotSchema),
      hourlyAverage: z.array(finalSlotSchema),
      cheapestWindow: finalWindowSchema.nullable(),
      energySettings: energySettingsSchema,
      monthlyFixedCosts: fixedCostsSchema,
      available: z.boolean(),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/electricity/window',
    query: object({ day, hours: z.coerce.number().int().min(1).max(24).optional() }),
    response: object({
      from: timestamp,
      to: timestamp,
      avgPrice: number,
      ...averages,
      avgFinalCentsKwh: number,
      avgBreakdown: breakdownSchema,
    }),
  },
  {
    method: 'get',
    path: '/electricity/appliances',
    response: object({
      appliances: z.array(
        object({ id: text, name: text, nameEn: text, kwh: number, durationMinutes: number }),
      ),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/electricity/cost',
    query: object({
      day,
      kwh: z.coerce.number().positive().max(1000),
      durationMinutes: z.coerce.number().int().min(15).max(1440).multipleOf(15),
    }),
    response: object({
      kwh: number,
      durationMinutes: number,
      vatRate: number,
      now: costWindow.nullable(),
      cheapest: costWindow.nullable(),
      mostExpensive: costWindow.nullable(),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/electricity/stats',
    query: object({ period: z.enum(['day', 'week', 'month']).optional() }),
    response: object({
      period: text,
      from: timestamp,
      to: timestamp,
      current: stat.nullable(),
      previousYear: stat.nullable(),
      changePct: nullableNumber,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/markets',
    query: object({ symbols: text.max(2200).optional() }),
    response: object({ quotes: z.array(quote), ...meta }),
  },
  {
    method: 'get',
    path: '/markets/search',
    query: object({ q: text.max(100).optional() }),
    response: object({ instruments: z.array(instrument), ...meta }),
  },
  {
    method: 'get',
    path: '/markets/:symbol',
    query: object({ range: z.enum(['intraday', '1M', '6M', '1Y', '5Y']).optional() }),
    response: object({
      instrument,
      quote: quote.nullable(),
      range: text,
      history: z.array(candle),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/currency',
    response: object({
      base: z.literal('EUR'),
      rates: z.array(object({ code: text, rate: number, changePct: number })),
      date,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/currency/convert',
    query: object({
      from: text.optional(),
      to: text.optional(),
      amount: z.coerce.number().min(-1e12).max(1e12).optional(),
    }),
    response: object({
      from: text,
      to: text,
      amount: number,
      rate: number,
      convertedAmount: number,
      date,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/currency/history',
    query: object({
      code: text.optional(),
      days: z.coerce.number().int().min(1).max(1826).optional(),
    }),
    response: object({
      base: z.literal('EUR'),
      code: text,
      history: z.array(object({ date, rate: number })),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/nameday',
    query: object({ date: date.optional() }),
    response: object({ date, names: z.array(text) }),
  },
  {
    method: 'get',
    path: '/calendar/today',
    query: object({ date: date.optional(), language: z.enum(['et', 'en']).optional() }),
    response: object({
      date,
      names: z.array(text),
      holidays: z.array(holiday),
      nextHoliday: holiday,
      daysUntilNextHoliday: number,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/transport/stops',
    query: object({ q: text.max(100).optional() }),
    response: object({ stops: z.array(stop), ...meta }),
  },
  {
    method: 'get',
    path: '/transport/departures',
    query: departuresQuerySchema,
    response: z.union([transportDeparturesSchema, legacyDeparturesSchema]),
  },
  {
    method: 'get',
    path: '/push/key',
    response: object({ enabled: z.boolean(), publicKey: text.nullable() }),
  },
  {
    method: 'post',
    path: '/auth/register',
    status: 201,
    body: object({
      email: z.email().max(254),
      password: strongPassword,
      displayName: text.min(1).max(80),
      draftToken: draftTokenSchema.optional(),
    }),
    response: object({ user, redirectTo: z.enum(['/', '/alusta']) }),
  },
  {
    method: 'post',
    path: '/auth/login',
    body: object({
      email: z.email().max(254),
      password: text.min(1).max(1024),
      draftToken: draftTokenSchema.optional(),
    }),
    response: object({ user, redirectTo: z.literal('/') }),
  },
  { method: 'post', path: '/auth/logout', status: 204, body: empty.optional() },
  {
    method: 'get',
    path: '/auth/me',
    auth: true,
    response: object({ user, redirectTo: z.literal('/') }),
  },
  { method: 'get', path: '/me/preferences', auth: true, response: preferences },
  {
    method: 'put',
    path: '/me/preferences',
    auth: true,
    body: preferencesPatchSchema,
    response: preferences,
  },
  { method: 'get', path: '/me/saved', auth: true, response: object({ items: z.array(article) }) },
  {
    method: 'post',
    path: '/me/saved',
    auth: true,
    status: 201,
    body: object({ articleId: text.min(1).max(100) }),
  },
  { method: 'delete', path: '/me/saved/:articleId', auth: true, status: 204 },
  { method: 'get', path: '/me/alerts', auth: true, response: object({ alerts: z.array(alert) }) },
  {
    method: 'post',
    path: '/me/alerts',
    auth: true,
    status: 201,
    body: object({
      thresholdCentsKwhWithVat: number.min(-1000).max(1000),
      enabled: z.boolean().optional(),
    }),
    response: object({ alert }),
  },
  { method: 'delete', path: '/me/alerts/:id', auth: true, status: 204 },
  {
    method: 'get',
    path: '/me/notifications',
    auth: true,
    response: object({
      notifications: z.array(notification),
      unreadCount: number.int().nonnegative(),
      ...meta,
    }),
  },
  {
    method: 'patch',
    path: '/me/notifications/:id',
    auth: true,
    body: object({ read: z.boolean() }),
    response: object({ notification }),
  },
  {
    method: 'post',
    path: '/me/push-subscriptions',
    auth: true,
    status: 201,
    body: pushSubscriptionInputSchema,
    response: object({ id: text }),
  },
  { method: 'delete', path: '/me/push-subscriptions/:id', auth: true, status: 204 },
  {
    method: 'get',
    path: '/me/portfolio',
    auth: true,
    response: object({
      holdings: z.array(valuedHolding),
      totalCostEur: number,
      totalValueEur: number,
      profitLossEur: number,
      profitLossPct: nullableNumber,
      partial: z.boolean(),
      ...meta,
    }),
  },
  {
    method: 'post',
    path: '/me/portfolio',
    auth: true,
    status: 201,
    body: holdingInput,
    response: object({ holding }),
  },
  {
    method: 'put',
    path: '/me/portfolio/:id',
    auth: true,
    body: holdingInput.partial(),
    response: object({ holding }),
  },
  { method: 'delete', path: '/me/portfolio/:id', auth: true, status: 204 },
  {
    method: 'get',
    path: '/me/stops',
    auth: true,
    response: object({ stops: z.array(favouriteStopSchema) }),
  },
  {
    method: 'post',
    path: '/me/stops',
    auth: true,
    status: 201,
    body: object({ stopId: stopIdSchema, ...stopFiltersSchema.partial().shape }),
  },
  { method: 'delete', path: '/me/stops/:stopId', auth: true, status: 204 },
  {
    method: 'get',
    path: '/me/digest/today',
    auth: true,
    response: object({
      sections: object({
        stories: sectionSchema,
        weather: sectionSchema,
        electricity: sectionSchema,
        portfolio: sectionSchema,
        forecast: sectionSchema,
        agenda: sectionSchema,
      }),
      date,
      content: digestContentSchema,
      createdAt: timestamp,
      ...meta,
    }),
  },
  {
    method: 'post',
    path: '/me/history',
    auth: true,
    status: 201,
    body: object({ articleId: text.min(1).max(100) }),
  },
  {
    method: 'get',
    path: '/me/history',
    auth: true,
    response: object({
      items: z.array(object({ article, openedAt: timestamp })),
      trackingEnabled: z.boolean(),
    }),
  },
  { method: 'delete', path: '/me/history', auth: true, status: 204 },
  {
    method: 'get',
    path: '/me/recommendations',
    auth: true,
    response: object({ items: z.array(article), ...meta }),
  },
  {
    method: 'get',
    path: '/admin/jobs',
    auth: true,
    admin: true,
    query: object({
      limit: z.coerce.number().int().min(1).max(200).optional(),
      name: z
        .string()
        .regex(/^[a-z][a-z0-9-]{0,80}$/)
        .optional(),
      status: z.enum(['running', 'success', 'failed', 'skipped']).optional(),
    }),
    response: object({
      jobs: z.array(
        object({
          id: text,
          name: text,
          startedAt: timestamp,
          finishedAt: timestamp.nullable(),
          status: z.enum(['running', 'success', 'failed', 'skipped']),
          trigger: z.enum(['manual', 'startup', 'cron', 'audit']),
          error: text.nullable(),
        }),
      ),
    }),
  },
];
const sceneResponse = (path: string) => {
  const schema = endpoints.find((e) => e.method === 'get' && e.path === path)?.response;
  if (!schema) throw new Error('Missing scene response schema: ' + path);
  return schema;
};
configureSceneSchemas({
  news: newsSceneDataSchema,
  weather: sceneResponse('/weather'),
  electricity: sceneResponse('/electricity'),
  'electricity-week': sceneResponse('/electricity/forecast/summary'),
  markets: sceneResponse('/markets'),
  'world-event': eventSchema,
  baltic: object({
    grid: sceneResponse('/baltic/grid').nullable(),
    interconnectors: sceneResponse('/baltic/interconnectors').nullable(),
    incidents: sceneResponse('/baltic/incidents').nullable(),
  }),
  transport: object({
    stops: z.array(object({ id: text, name: text, departures: legacyDeparturesSchema })),
  }),
  calendar: sceneResponse('/calendar/today'),
  digest: sceneResponse('/me/digest/today'),
  signals: object({
    centralBanks: sceneResponse('/signals/central-banks').nullable(),
    commodities: sceneResponse('/signals/commodities').nullable(),
    macro: sceneResponse('/signals/macro').nullable(),
  }),
});
configurePreviewSchemas(endpoints);
configureCatalogueSamples(endpoints);
configureAggregateSchemas(endpoints);
configureEmbeddedSchemas(endpoints);
configureInputSchemas(endpoints);
export const contractMiddleware = createContractMiddleware(endpoints);
export const openApiDocument = () =>
  createOpenApiDocument(endpoints, healthSchema, errorResponseSchema, streamSchemas);
