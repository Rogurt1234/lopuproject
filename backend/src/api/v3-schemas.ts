import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { indexHeatmapQuerySchema, indexHeatmapSchema } from './index-heatmap-types.js';
import { screenUpdatedSchema } from './screen-stream-types.js';
import { articleSchema, countryTagsSchema, locationSchema } from './article.js';
import { alertTriggeredSchema, collectionSchema } from './v4-types.js';
import { deviceStreamSchemas } from './device-types.js';
import { setupStreamSchemas } from './phone-setup.js';
import { remoteStreamSchemas } from './remote-display.js';
import { rotationStreamSchema } from './display-commands.js';
import { homeStreamSchemas } from './home-types.js';
import { householdStreamSchemas } from './household-types.js';
import { forecastUpdatedSchema } from './forecast-types.js';
import { deviceBroadcastSchema } from './admin-types.js';
import {
  transportStreamSchemas,
  streamTopicsSchema,
  transportLineCsvSchema,
  transportStopCsvSchema,
} from './transport-types.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const time = z.iso.datetime({ offset: true }),
  date = z.iso.date(),
  text = z.string(),
  num = z.number(),
  nullable = num.nullable(),
  meta = { updatedAt: time, stale: z.boolean() };
export const marketRangeSchema = z.enum(['1D', '5D', '1M', '6M', '1Y', '5Y']);
export const candleIntervalSchema = z.enum(['1m', '5m', '15m', '30m', '1h', '1d', '1wk', '1mo']);
export const marketCandleSchema = object({
  time,
  open: num,
  high: num,
  low: num,
  close: num,
  volume: nullable,
});
export const eventSchema = object({
  id: text,
  title: text,
  category: text,
  importance: num.int().min(0).max(100),
  isBreaking: z.boolean(),
  location: locationSchema,
  countries: countryTagsSchema,
  startedAt: time,
  updatedAt: time,
  outletCount: num.int().min(2),
  articles: z.array(articleSchema),
});
const citations = z.array(text.min(1)).min(1);
export const briefingStepSchema = object({
  kind: z.enum(['where', 'what', 'sources', 'context', 'timeline']),
  text,
  focus: object({ lat: num, lon: num, zoom: num.min(0).max(20) }).optional(),
  articleIds: citations,
  sentences: z.array(object({ text: text.min(1), articleIds: citations })).min(1),
});
export const tickSchema = object({
  symbol: text,
  price: num.positive(),
  currency: text,
  time,
  live: z.boolean(),
  provider: text,
  ...meta,
});
export const electricityPublishedSchema = object({
  area: z.literal('ee'),
  date,
  resolutionMinutes: z.union([z.literal(15), z.literal(60)]),
  slotCount: num.int().positive(),
  ...meta,
  stale: z.literal(false),
});
export const streamSchemas = {
  'screen.updated': screenUpdatedSchema,
  ...transportStreamSchemas,
  'device.broadcast': object({
    deviceId: text,
    generation: num.int().nonnegative(),
    broadcast: deviceBroadcastSchema,
    updatedAt: time,
  }),
  'notification.unread': object({
    unreadCount: num.int().nonnegative(),
    updatedAt: time,
    stale: z.literal(false),
  }),
  'electricity.forecast.updated': forecastUpdatedSchema,
  'positions.updated': object({
    layer: z.enum(['ships', 'flights']),
    collection: collectionSchema,
    reset: z.boolean(),
    updatedAt: time,
    stale: z.boolean(),
  }),
  ...deviceStreamSchemas,
  ...setupStreamSchemas,
  ...remoteStreamSchemas,
  ...rotationStreamSchema,
  ...homeStreamSchemas,
  ...householdStreamSchemas,
  'alert.triggered': alertTriggeredSchema,
  'event.breaking': object({ event: eventSchema, ...meta, stale: z.literal(false) }),
  'event.updated': object({ event: eventSchema, ...meta, stale: z.literal(false) }),
  'price.tick': tickSchema,
  'electricity.published': electricityPublishedSchema,
};
export type StreamType = keyof typeof streamSchemas;
const symbols = text
    .min(1)
    .max(400)
    .regex(/^[A-Za-z0-9^.=,-]+$/),
  limit = z.coerce.number().int().min(1).max(100).optional(),
  universe = z.enum(['baltic', 'us', 'eu']);
const mover = object({
  symbol: text,
  name: text,
  currency: text,
  price: num,
  changePct: num,
  volume: nullable,
});
export const v3Endpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/events',
    query: object({
      since: time.optional(),
      language: z.enum(['et', 'en']).optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      minImportance: z.coerce.number().min(0).max(100).optional(),
      limit: z.coerce.number().int().min(1).max(200).optional(),
    }),
    response: object({ events: z.array(eventSchema), ...meta }),
  },
  {
    method: 'get',
    path: '/events/:id/briefing',
    query: object({ language: z.enum(['et', 'en']).optional() }),
    response: object({
      eventId: text,
      language: z.enum(['et', 'en']),
      mode: z.literal('extractive'),
      steps: z.array(briefingStepSchema),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/stream',
    stream: true,
    query: object({
      symbols: symbols.optional(),
      topics: streamTopicsSchema.optional(),
      lines: transportLineCsvSchema.optional(),
      stopIds: transportStopCsvSchema.optional(),
      bbox: text.optional(),
      zoom: z.coerce.number().int().min(0).max(22).optional(),
      lastEventId: text.regex(/^\d{1,10}$/).optional(),
    }),
  },
  {
    method: 'get',
    path: '/markets/heatmap',
    query: indexHeatmapQuerySchema,
    response: z.union([
      indexHeatmapSchema,
      object({
        universe,
        sectors: z.array(
          object({
            sector: text,
            sectorId: text,
            sectorNames: object({ et: text, en: text }),
            symbols: z.array(
              object({
                symbol: text,
                name: text,
                currency: text,
                price: nullable,
                changePct: nullable,
                marketCap: nullable,
              }),
            ),
          }),
        ),
        ...meta,
      }),
    ]),
  },
  {
    method: 'get',
    path: '/markets/movers',
    query: object({
      universe: universe.optional(),
      limit: z.coerce.number().int().min(1).max(20).optional(),
    }),
    response: object({
      universe,
      gainers: z.array(mover),
      losers: z.array(mover),
      mostActive: z.array(mover),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/markets/whatif',
    query: object({
      symbol: text.min(1).max(20),
      amount: z.coerce.number().positive().max(1e9),
      date,
    }),
    response: object({
      symbol: text,
      amountEur: num,
      requestedDate: date,
      purchaseDate: date,
      valuationDate: date,
      currency: text,
      shares: num,
      purchasePrice: num,
      currentPrice: num,
      initialFxRate: num,
      currentFxRate: num,
      priceValueEur: num,
      dividendsEur: nullable,
      dividendsIncluded: z.boolean(),
      finalValueEur: num,
      gainEur: num,
      returnPct: num,
      dividendMethod: z.enum(['cash-no-reinvestment', 'unavailable']),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/markets/:symbol/candles',
    query: object({
      range: marketRangeSchema.optional(),
      interval: candleIntervalSchema.optional(),
    }),
    response: object({
      symbol: text,
      currency: text,
      range: marketRangeSchema,
      interval: candleIntervalSchema,
      candles: z.array(marketCandleSchema),
      provider: text,
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/markets/:symbol/news',
    query: object({ limit }),
    response: object({ symbol: text, items: z.array(articleSchema), ...meta }),
  },
  {
    method: 'get',
    path: '/markets/:symbol/profile',
    query: object({ language: z.enum(['et', 'en']).optional() }),
    response: object({
      symbol: text,
      name: text,
      exchange: text,
      currency: text,
      sector: text.nullable(),
      sectorId: text.nullable(),
      sectorNames: object({ et: text, en: text }).nullable(),
      marketCap: nullable,
      fiftyTwoWeekLow: nullable,
      fiftyTwoWeekHigh: nullable,
      peRatio: nullable,
      dividendYield: nullable,
      provider: text,
      ...meta,
    }),
  },
];
