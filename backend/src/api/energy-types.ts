import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
export const energySettingsSchema = o({
  operator: z.string().min(1).max(80),
  package: z.string().min(1).max(80),
  fuseAmps: z.number().int().min(0).max(1000),
  phaseCount: z.union([z.literal(1), z.literal(3)]),
  contract: z.enum(['spot', 'fixed']),
  sellerMarginCentsKwh: z.number().min(-100).max(100),
  fixedPriceCentsKwh: z.number().min(-100).max(1000).nullable(),
  monthlyConsumptionKwh: z.number().positive().max(1000000).nullable(),
  showVat: z.literal(true),
});
export type EnergySettings = z.infer<typeof energySettingsSchema>;
export const defaultEnergy: EnergySettings = {
  operator: 'elektrilevi',
  package: 'vork-2',
  fuseAmps: 25,
  phaseCount: 3,
  contract: 'spot',
  sellerMarginCentsKwh: 0,
  fixedPriceCentsKwh: null,
  monthlyConsumptionKwh: null,
  showVat: true,
};
export const componentSchema = o({
  id: z.string(),
  code: z.enum(['renewable', 'supplySecurity', 'balancing', 'excise', 'vat']),
  name_et: z.string(),
  name_en: z.string(),
  unit: z.enum(['c/kWh', '€/month', '%']),
  valueExVat: z.number().min(0).max(100),
  validFrom: t,
  validTo: t.nullable(),
  sourceUrl: z.url(),
});
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/);
export const networkRuleSchema = o({
  months: z.array(z.number().int().min(1).max(12)),
  weekdays: z.array(z.number().int().min(1).max(7)),
  from: clock,
  to: clock,
  clock: z.enum(['local', 'standard']),
  holidays: z.boolean(),
});
export const networkSchema = o({
  id: z.string(),
  operator: z.string(),
  operatorName: z.string(),
  package: z.string(),
  packageName: z.string(),
  dayRate: z.number().nonnegative(),
  nightRate: z.number().nonnegative(),
  peakRate: z.number().nonnegative().nullable(),
  weekendPeakRate: z.number().nonnegative().nullable(),
  monthlyFee: z.array(
    o({
      phaseCount: z.union([z.literal(1), z.literal(3)]),
      fromAmps: z.number().nonnegative(),
      toAmps: z.number().nonnegative(),
      fixedEur: z.number().nonnegative(),
      perAmpEur: z.number().nonnegative(),
    }),
  ),
  rules: o({
    timezone: z.string(),
    day: z.array(networkRuleSchema),
    peak: z.array(networkRuleSchema),
    weekendPeak: z.array(networkRuleSchema),
  }),
  validFrom: t,
  validTo: t.nullable(),
  sourceUrl: z.url(),
  approvedSourceUrl: z.url(),
});
export const breakdownSchema = o({
  energy: z.number(),
  sellerMargin: z.number(),
  network: z.number(),
  renewable: z.number(),
  supplySecurity: z.number(),
  balancing: z.number(),
  excise: z.number(),
  vat: z.number(),
});
export const finalSlotSchema = o({
  from: t,
  to: t,
  price: z.number(),
  priceEurMwh: z.number(),
  priceCentsKwh: z.number(),
  priceCentsKwhWithVat: z.number(),
  spotCentsKwh: z.number(),
  breakdown: breakdownSchema,
  finalCentsKwh: z.number(),
  networkPeriod: z.enum(['day', 'night']),
  networkBand: z.enum(['day', 'night', 'peak', 'weekend-peak']),
});
export const finalWindowSchema = o({
  hours: z.number(),
  from: t,
  to: t,
  avgPrice: z.number(),
  avgPriceEurMwh: z.number(),
  avgPriceCentsKwh: z.number(),
  avgPriceCentsKwhWithVat: z.number(),
  avgFinalCentsKwh: z.number(),
  avgBreakdown: breakdownSchema,
});
export const fixedCostsSchema = o({
  networkExVatEur: z.number(),
  vatEur: z.number(),
  totalEur: z.number(),
});
