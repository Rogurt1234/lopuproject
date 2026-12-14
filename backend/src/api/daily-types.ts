import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as t } from './v4-types.js';
import { citySchema } from '../validation.js';
const s = z.string(),
  n = z.number(),
  nil = n.nullable(),
  date = z.iso.date();
export const publicDataMeta = {
  available: z.boolean(),
  updatedAt: t,
  stale: z.boolean(),
  source: s,
  sourceUrl: s,
  attribution: s,
  reason: s.nullable(),
};
export const transitStatusSchema = o({
  feed: o({
    id: z.literal('national-gtfs'),
    importedAt: t.nullable(),
    coverageFrom: t.nullable(),
    coverageTo: t.nullable(),
    stopCount: n.int().nonnegative(),
    departureCount: n.int().nonnegative(),
  }),
  ...publicDataMeta,
});
export const ferriesSchema = o({
  date,
  timezone: z.literal('Europe/Tallinn'),
  routes: z.array(o({ id: s, name: s })),
  departures: z.array(
    o({ id: s, routeId: s, route: s, from: s, to: s, scheduledAt: t, realtime: z.literal(false) }),
  ),
  capacityAvailable: z.literal(false),
  ...publicDataMeta,
});
export const airportFlightSchema = o({
  id: s,
  number: s,
  airline: s.nullable(),
  destination: s,
  scheduledAt: t,
  estimatedAt: t.nullable(),
  status: s.nullable(),
});
export const airportSchema = o({
  airport: z.literal('TLL'),
  direction: z.enum(['departures', 'arrivals']),
  date,
  flights: z.array(airportFlightSchema),
  ...publicDataMeta,
});
export const roadsDataSchema = o({
  weather: z.array(
    o({
      id: s,
      name: s,
      lat: n.min(-90).max(90),
      lon: n.min(-180).max(180),
      airTempC: nil,
      roadTempC: nil,
      surface: s.nullable(),
      observedAt: t.nullable(),
    }),
  ),
  warnings: z.array(
    o({ id: s, title: s, description: s, lat: nil, lon: nil, updatedAt: t.nullable() }),
  ),
  iceRoads: z.array(
    o({
      id: s,
      description: s,
      open: z.boolean().nullable(),
      maxWeightTonnes: nil,
      updatedAt: t.nullable(),
    }),
  ),
});
export const roadsSchema = roadsDataSchema.extend({
  ...publicDataMeta,
  iceRoadsReason: s.nullable(),
});
export const radarSchema = o({
  frames: z.array(o({ time: t, kind: z.literal('observed'), tileUrl: s })),
  bounds: z.tuple([z.literal(-180), z.literal(-85), z.literal(180), z.literal(85)]),
  maxZoom: z.literal(7),
  forecastAvailable: z.literal(false),
  ...publicDataMeta,
});
export const nowcastSchema = o({
  location: o({ lat: n, lon: n }),
  method: z.literal('model'),
  resolutionMinutes: z.literal(15),
  slots: z.array(o({ time: t, precipMm: nil })),
  rainStartsAt: t.nullable(),
  rainStartsInMinutes: nil,
  ...publicDataMeta,
});
export const airDataSchema = o({
  pm25: nil,
  pm10: nil,
  europeanAqi: nil,
  alderPollen: nil,
  birchPollen: nil,
  grassPollen: nil,
});
export const kpDataSchema = o({
  current: o({ time: t, kp: n.min(0).max(9) }).nullable(),
  forecast: z.array(
    o({ time: t, kp: n.min(0).max(9), kind: z.enum(['observed', 'estimated', 'predicted']) }),
  ),
});
export const natureSchema = o({
  city: citySchema,
  air: airDataSchema.extend(publicDataMeta),
  aurora: kpDataSchema.extend(publicDataMeta),
  updatedAt: t,
  stale: z.boolean(),
});
export const holidaysSchema = o({
  year: n.int(),
  holidays: z.array(o({ date, name: s, name_et: s, name_en: s })),
  sourceUrl: s,
  updatedAt: t,
  stale: z.literal(false),
});
const coordinates = {
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
};
export const dailyEndpoints: Endpoint[] = [
  { method: 'get', path: '/transport/status', response: transitStatusSchema },
  {
    method: 'get',
    path: '/transport/airport',
    query: o({ date: date.optional(), direction: z.enum(['departures', 'arrivals']).optional() }),
    response: airportSchema,
  },
  { method: 'get', path: '/weather/radar', response: radarSchema },
  { method: 'get', path: '/weather/radar/tiles/:time/:z/:x/:y.png', binary: 'image/png' },
  { method: 'get', path: '/weather/nowcast', query: o(coordinates), response: nowcastSchema },
  {
    method: 'get',
    path: '/weather/nature',
    query: o({ city: s.optional() }),
    response: natureSchema,
  },
  {
    method: 'get',
    path: '/calendar/holidays',
    query: o({
      year: z.coerce.number().int().min(1900).max(2200).optional(),
      language: z.enum(['et', 'en']).optional(),
    }),
    response: holidaysSchema,
  },
];
