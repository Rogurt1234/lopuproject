import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
export const marketIndexSchema = z.enum(['sp500', 'eurostoxx50', 'omxt']);
export type MarketIndex = z.infer<typeof marketIndexSchema>;
export const indexHeatmapQuerySchema = o({
  index: marketIndexSchema.optional(),
  universe: z.enum(['baltic', 'us', 'eu']).optional(),
  language: z.enum(['et', 'en']).optional(),
}).refine((value) => !(value.index && value.universe), 'Choose index or legacy universe.');
const n = z.number().finite(),
  nil = n.nullable(),
  count = n.int().nonnegative();
export const indexHeatmapSymbolSchema = o({
  symbol: z.string(),
  name: z.string(),
  currency: z.string(),
  price: nil,
  changePct: nil,
  marketCap: nil,
  isTop100: z.boolean().nullable(),
  live: z.boolean(),
  delayed: z.boolean(),
  observedAt: timestamp.nullable(),
});
export const indexHeatmapSectorSchema = o({
  sector: z.string(),
  sectorId: z.string(),
  sectorNames: o({ et: z.string(), en: z.string() }),
  symbols: z.array(indexHeatmapSymbolSchema),
  others: o({ count, pricedCount: count, marketCap: nil, changePct: nil }).nullable(),
});
export const indexHeatmapSchema = o({
  index: marketIndexSchema,
  previousTradingDay: z.iso.date().optional(),
  name: z.string(),
  currency: z.enum(['EUR', 'USD']),
  constituentsAsOf: z.iso.date(),
  constituentsUpdatedAt: timestamp,
  constituentsStale: z.boolean(),
  constituentCount: count,
  pricedCount: count,
  marketCapCount: count,
  top100Complete: z.boolean(),
  marketCapBasis: z.literal('provider-reported-symbol'),
  sectors: z.array(indexHeatmapSectorSchema),
  attribution: z.array(o({ name: z.string(), url: z.string(), license: z.string() })),
  available: z.boolean(),
  reason: z.string().nullable(),
  updatedAt: timestamp,
  stale: z.boolean(),
});
export type IndexHeatmap = z.infer<typeof indexHeatmapSchema>;
