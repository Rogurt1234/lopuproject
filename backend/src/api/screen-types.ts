import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { articleSchema } from './article.js';
import { eventSchema } from './v3-schemas.js';
import { finalSlotSchema } from './energy-types.js';
import { nowSummarySchema, euriborSchema, macroEnrichment } from './data-finalisation-types.js';
import { indexHeatmapSchema } from './index-heatmap-types.js';
import { weatherDataSchema } from '../services/weather.js';
import { quoteSchema } from '../services/markets.js';
import { transportDeparturesSchema } from './transport-types.js';
import { serverErrorCodeSchema } from './conventions/error-catalog.js';
import { clockContext } from './clock.js';
import { screenRotationItem } from './display-scenes.js';
export const screenLayoutSchema = z.enum(['desktop', 'portrait', 'landscape', 'mobile']);
export const screenQuerySchema = o({ layout: screenLayoutSchema.default('desktop') });
const meta = { updatedAt: t, stale: z.boolean() },
  s = z.string(),
  n = z.number().finite(),
  nil = n.nullable();
const section = <T extends z.ZodType>(data: T) =>
  z.union([
    o({ status: z.enum(['ok', 'stale']), data }),
    o({
      status: z.enum(['error', 'unavailable']),
      error: o({ code: serverErrorCodeSchema, message: s }),
    }),
  ]);
export const screenEventSchema = eventSchema.omit({ articles: true });
const city = o({ id: s, name: s, lat: n, lon: n });
export const screenHeaderSchema = o({
  date: z.iso.date(),
  displayName: s,
  city,
  language: z.enum(['et', 'en']),
  namedays: z.array(s),
  clock: clockContext.optional(),
});
export const screenWeatherSchema = o({
  city,
  current: weatherDataSchema.shape.current.extend({ description: s }).strict(),
  hourly: weatherDataSchema.shape.hourly,
  daily: weatherDataSchema.shape.daily,
  ...meta,
});
export const screenIndexSchema = indexHeatmapSchema.extend({
  selection: z.enum(['all', 'top100', 'largest-known-caps']),
});
export const screenSignalsSchema = o({
  euribor: euriborSchema
    .extend({ rates: z.array(euriborSchema.shape.rates.element.omit({ history: true })).length(3) })
    .nullable(),
  macro: z.array(o({ id: s, name_et: s, name_en: s, latest: macroEnrichment.latest })).max(3),
  commodities: z
    .array(
      o({
        id: s,
        name_et: s,
        name_en: s,
        priceEur: nil,
        eurUnit: s,
        changePct: nil,
        observedAt: t.nullable(),
        whyItMatters: o({ et: s, en: s }),
      }),
    )
    .max(4),
  ...meta,
});
export const screenSchema = o({
  layout: screenLayoutSchema,
  generatedAt: t,
  refreshAfterSeconds: n.int().positive(),
  rotation: z.array(screenRotationItem).max(16).optional(),
  sections: o({
    header: section(screenHeaderSchema),
    news: section(
      o({
        lead: articleSchema.nullable(),
        headlines: z.array(articleSchema).max(10),
        events: z.array(screenEventSchema).max(5),
        ...meta,
      }),
    ),
    weather: section(screenWeatherSchema),
    electricity: section(
      o({ summary: nowSummarySchema, prices: z.array(finalSlotSchema).max(100), ...meta }),
    ),
    heatmaps: section(o({ items: z.array(screenIndexSchema).length(3), ...meta })),
    watchlist: section(
      o({ quotes: z.array(quoteSchema.strict()), missingSymbols: z.array(s), ...meta }),
    ),
    signals: section(screenSignalsSchema),
    departures: section(transportDeparturesSchema),
    map: section(o({ events: z.array(screenEventSchema).max(10), ...meta })),
    notifications: section(o({ unreadCount: n.int().nonnegative() })),
  }),
  ...meta,
});
export type ScreenData = z.infer<typeof screenSchema>;
export type ScreenLayout = z.infer<typeof screenLayoutSchema>;
