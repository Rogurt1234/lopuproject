import { z } from 'zod';
import { commodityEnrichment, macroEnrichment } from './data-finalisation-types.js';
import { sectionSchema } from './availability.js';
import type { Endpoint } from './schemas.js';
import { articleSchema, locationSchema } from './article.js';
import { eventSchema } from './v3-schemas.js';
import {
  strict as o,
  timestamp as t,
  sectionMeta as m,
  layerSchema,
  collectionSchema,
  ruleSchema,
  ruleInputSchema,
  ruleWithFields,
  notificationSchema,
  connectorIdSchema,
} from './v4-types.js';
const s = z.string(),
  n = z.number(),
  nil = n.nullable(),
  date = z.iso.date();
export const timeInput = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
export const rangeQuery = { from: timeInput.optional(), to: timeInput.optional() };
export const connectorSchema = o({
  id: connectorIdSchema,
  name: s,
  from: z.literal('EE'),
  to: z.enum(['FI', 'LV']),
  flowMw: nil,
  nominalCapacityMw: nil,
  capacityExportMw: nil,
  capacityImportMw: nil,
  status: z.enum(['normal', 'reduced', 'outage']).nullable(),
  statusBasis: s,
  observedAt: t.nullable(),
  available: z.boolean(),
});
export const interconnectorsSchema = o({
  interconnectors: z.array(connectorSchema),
  source: s,
  sourceUrl: s,
  ...m,
});
export const gridSchema = o({
  country: z.literal('EE'),
  observedAt: t.nullable(),
  productionMw: nil,
  consumptionMw: nil,
  importMw: nil,
  exportMw: nil,
  systemBalanceMw: nil,
  mix: z.array(o({ id: s, name_et: s, name_en: s, mw: n, derived: z.boolean() })),
  source: s,
  sourceUrl: s,
  ...m,
});
export const incidentsSchema = o({
  incidents: z.array(
    o({
      id: s,
      title: s,
      assetIds: z.array(s),
      startedAt: t,
      endedAt: t.nullable(),
      severity: n,
      status: z.enum(['historical', 'reported']),
      source: s,
      sourceUrl: s,
      articleIds: z.array(s),
      location: locationSchema.nullable(),
    }),
  ),
  ...m,
});
export const shipsSchema = o({
  area: z.literal('gulf-of-finland'),
  from: t,
  to: t,
  totalVessels: n.int().nonnegative(),
  byType: z.array(o({ code: n.nullable(), name_et: s, name_en: s, count: n.int().nonnegative() })),
  coverageStartedAt: t.nullable(),
  complete24h: z.boolean(),
  ...m,
});
export const countryPageSchema = o({
  sections: o({
    profile: sectionSchema,
    indicators: sectionSchema,
    exchangeRate: sectionSchema,
    weather: sectionSchema,
    events: sectionSchema,
    layers: sectionSchema,
    trade: sectionSchema,
    travelAdvisory: sectionSchema,
  }),
  iso2: s,
  name: s,
  name_et: s,
  name_en: s,
  language: z.enum(['et', 'en']),
  profile: o({
    capital: s.nullable(),
    population: nil,
    populationYear: nil,
    currencies: z.array(o({ code: s, name: s.nullable() })),
    languages: z.array(s),
    flagSvgUrl: s.nullable(),
    lat: n,
    lon: n,
    source: s,
    sourceUrl: s,
    ...m,
  }),
  indicators: o({
    items: z.array(o({ id: s, name: s, unit: s, values: z.array(o({ year: n, value: nil })) })),
    source: s,
    sourceUrl: s,
    ...m,
  }),
  exchangeRate: o({
    base: z.literal('EUR'),
    code: s.nullable(),
    rate: nil,
    date: date.nullable(),
    source: s,
    ...m,
  }),
  weather: o({
    capital: s.nullable(),
    tempC: nil,
    windMs: nil,
    code: nil,
    description_et: s.nullable(),
    description_en: s.nullable(),
    description: s.nullable(),
    observedAt: t.nullable(),
    source: s,
    ...m,
  }),
  events: z.array(eventSchema),
  layers: collectionSchema,
  estonia: o({
    trade: o({ year: nil, exportsEur: nil, importsEur: nil, source: s, sourceUrl: s, ...m }),
    travelAdvisory: o({
      exists: z.boolean().nullable(),
      title: s.nullable(),
      url: s.nullable(),
      source: s,
      ...m,
    }),
  }),
  ...m,
});
export const banksSchema = o({
  banks: z.array(
    o({
      id: z.enum(['ecb', 'fed', 'boe']),
      name: s,
      rates: z.array(o({ id: s, name: s, ratePct: n, from: date.nullable() })),
      nextMeeting: date.nullable(),
      meetingSourceUrl: s,
      source: s,
      sourceUrl: s,
      ...m,
    }),
  ),
  ...m,
});
export const commoditiesSchema = o({
  items: z.array(
    o({
      id: z.enum(['brent', 'ttf', 'gold', 'wheat']),
      symbol: s,
      name_et: s,
      name_en: s,
      price: nil,
      currency: s,
      unit: s,
      changePct: nil,
      observedAt: t.nullable(),
      ...commodityEnrichment,
      source: s,
      sourceUrl: s,
      attribution: s,
      ...m,
    }),
  ),
  ...m,
});
export const macroSchema = o({
  region: z.enum(['ee', 'eu']),
  geo: z.enum(['EE', 'EU27_2020']),
  indicators: z.array(
    o({
      id: z.enum(['inflation', 'unemployment', 'gdp-growth']),
      name_et: s,
      name_en: s,
      unit: s,
      frequency: z.enum(['month', 'quarter']),
      ...macroEnrichment,
      values: z.array(o({ period: s, value: nil })),
      ...m,
    }),
  ),
  source: z.literal('Eurostat'),
  sourceUrl: s,
  ...m,
});
const ruleSettings = {
  minSeverity: n.int().min(0).max(100).optional(),
  enabled: z.boolean().optional(),
};
export const ruleCreate = ruleWithFields(ruleSettings);
function rulePatchSchema<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.union(
    ruleInputSchema.options.map((rule) =>
      o({
        ...ruleSettings,
        ...shape,
        type: rule.shape.type.optional(),
        params: rule.shape.params.optional(),
      }),
    ),
  );
}
export const rulePatch = rulePatchSchema({});
export const rulePatchWithId = rulePatchSchema({ id: s.min(1).max(200) });
const ruleResult = o({ rule: ruleSchema });
const countKeys = Object.fromEntries(
  [
    'earthquakes',
    'natural',
    'disasters',
    'wildfires',
    'news-events',
    'conflict',
    'weather-alerts',
    'flights',
    'ships',
    'cables',
    'energy',
  ].map((id) => [id, n.int().nonnegative()]),
);
export const timelineSchema = o({
  from: t,
  to: t,
  bucket: z.enum(['hour', 'day']),
  buckets: z.array(o({ from: t, to: t, counts: z.object(countKeys).strict() })),
  ...m,
});
export const v4Endpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/layers',
    response: o({ layers: z.array(layerSchema), updatedAt: t, stale: z.boolean() }),
  },
  {
    method: 'get',
    path: '/layers/:id',
    query: o({
      bbox: s.optional(),
      zoom: z.coerce.number().int().min(0).max(22).optional(),
      ...rangeQuery,
      limit: z.coerce.number().int().min(1).max(5000).optional(),
    }),
    response: collectionSchema,
  },
  { method: 'get', path: '/baltic/interconnectors', response: interconnectorsSchema },
  { method: 'get', path: '/baltic/grid', response: gridSchema },
  { method: 'get', path: '/baltic/incidents', response: incidentsSchema },
  { method: 'get', path: '/baltic/ships', response: shipsSchema },
  {
    method: 'get',
    path: '/countries/:iso2',
    query: o({ language: z.enum(['et', 'en']).optional() }),
    response: countryPageSchema,
  },
  {
    method: 'get',
    path: '/countries/:iso2/timeline',
    query: o({
      ...rangeQuery,
      limit: z.coerce.number().int().min(1).max(500).optional(),
      language: z.enum(['et', 'en']).optional(),
    }),
    response: o({
      iso2: s,
      language: z.enum(['et', 'en']),
      from: t,
      to: t,
      events: z.array(eventSchema),
      news: z.array(articleSchema),
      truncated: z.boolean(),
      ...m,
    }),
  },
  {
    method: 'get',
    path: '/signals/central-banks',
    query: o({ language: z.enum(['et', 'en']).optional() }),
    response: banksSchema,
  },
  { method: 'get', path: '/signals/commodities', response: commoditiesSchema },
  {
    method: 'get',
    path: '/signals/macro',
    query: o({ region: z.enum(['ee', 'eu']).optional() }),
    response: macroSchema,
  },
  {
    method: 'get',
    path: '/me/alert-rules',
    auth: true,
    response: o({ rules: z.array(ruleSchema), updatedAt: t, stale: z.literal(false) }),
  },
  {
    method: 'post',
    path: '/me/alert-rules',
    auth: true,
    status: 201,
    body: ruleCreate,
    response: ruleResult,
  },
  {
    method: 'put',
    path: '/me/alert-rules',
    auth: true,
    body: rulePatchWithId,
    response: ruleResult,
  },
  { method: 'delete', path: '/me/alert-rules', auth: true, body: o({ id: s.min(1) }), status: 204 },
  { method: 'put', path: '/me/alert-rules/:id', auth: true, body: rulePatch, response: ruleResult },
  { method: 'delete', path: '/me/alert-rules/:id', auth: true, status: 204 },
  {
    method: 'post',
    path: '/me/notifications/:id/read',
    auth: true,
    response: o({ notification: notificationSchema }),
  },
  {
    method: 'get',
    path: '/timeline/summary',
    query: o({ ...rangeQuery, bucket: z.enum(['hour', 'day']).optional() }),
    response: timelineSchema,
  },
];
