import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { stopIdSchema, uniqueStrings } from '../validation.js';

const text = z.string();
const nullable = z.number().nullable();
export const transportMeta = {
  available: z.boolean(),
  reason: text.nullable(),
  source: text,
  sourceUrl: text,
  attribution: text,
  updatedAt: t,
  stale: z.boolean(),
};
export const transportTypeSchema = z.enum(['bus', 'tram', 'trolley', 'train']);
export const transportStopSchema = o({
  id: stopIdSchema,
  name: text,
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  code: text.nullable(),
});
const opaqueId = text.trim().min(1).max(200);
export const transportColorSchema = text.regex(/^#[\da-f]{6}$/i).nullable();
export const transportLineSchema = o({
  id: opaqueId,
  shortName: text,
  type: transportTypeSchema,
  color: transportColorSchema,
  directions: z.array(o({ id: opaqueId, headsign: text })),
});
export function transportCsv(item: z.ZodType<string>, limit: number) {
  return text
    .min(1)
    .max(4000)
    .superRefine((value, context) => {
      const values = value.split(',').map((part) => part.trim());
      if (
        values.length > limit ||
        new Set(values).size !== values.length ||
        values.some((part) => !item.safeParse(part).success)
      )
        context.addIssue({
          code: 'custom',
          message: `Expected 1–${limit} distinct valid comma-separated values.`,
        });
    });
}
const coordinates = {
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
};
export const nearbyStopsQuerySchema = o({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(100).max(5000).default(1000),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
export const nearbyStopsSchema = o({
  origin: o({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }),
  radiusMeters: z.number().int().min(100).max(5000),
  walkingEstimate: z.literal('straight-line'),
  stops: z
    .array(
      transportStopSchema.extend({
        distanceMeters: z.number().nonnegative(),
        walkingMinutes: z.number().int().nonnegative(),
        lines: z.array(transportLineSchema),
      }),
    )
    .max(20),
  ...transportMeta,
});
export const departuresQuerySchema = o({
  stopIds: transportCsv(stopIdSchema, 10).optional(),
  stopId: stopIdSchema.optional(),
  ...coordinates,
}).superRefine((value, context) => {
  if (Boolean(value.stopIds) === Boolean(value.stopId))
    context.addIssue({ code: 'custom', message: 'Supply either stopIds or the legacy stopId.' });
  if ((value.lat === undefined) !== (value.lon === undefined))
    context.addIssue({ code: 'custom', message: 'Both origin coordinates are required.' });
  if (value.stopId && (value.lat !== undefined || value.lon !== undefined))
    context.addIssue({ code: 'custom', message: 'Walking origins require stopIds.' });
});
export const transportDepartureSchema = o({
  lineId: text,
  route: text,
  directionId: text.nullable(),
  headsign: text,
  type: transportTypeSchema,
  color: transportColorSchema,
  scheduledAt: t,
  realtimeAt: t.nullable(),
  minutesUntil: z.number().int(),
  isRealtime: z.boolean(),
  delaySeconds: nullable,
  vehicleId: text.nullable(),
  leaveIn: z.number().int().nullable(),
});
export const transportDeparturesSchema = o({
  stops: z
    .array(
      o({
        stop: transportStopSchema,
        walking: o({
          minutes: z.number().int().nonnegative().nullable(),
          distanceMeters: nullable,
          weatherExtraMinutes: z.number().int().nonnegative(),
          origin: z.enum(['request', 'consented-address']).nullable(),
          reason: z.enum(['ORIGIN_REQUIRED', 'WEATHER_UNAVAILABLE']).nullable(),
        }),
        departures: z.array(transportDepartureSchema).max(300),
        available: z.boolean(),
        reason: text.nullable(),
        updatedAt: t,
        stale: z.boolean(),
      }),
    )
    .max(10),
  ...transportMeta,
});
export const legacyDeparturesSchema = o({
  stop: transportStopSchema,
  departures: z
    .array(
      o({
        route: text,
        mode: text,
        destination: text,
        scheduledAt: t,
        expectedAt: t,
        delaySeconds: z.number(),
        realtime: z.boolean(),
      }),
    )
    .max(300),
  updatedAt: t,
  stale: z.boolean(),
});
export const transportVehicleSchema = o({
  id: text,
  lineId: text,
  line: text,
  headsign: text.nullable(),
  type: transportTypeSchema,
  color: transportColorSchema,
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  heading: z.number().min(0).lt(360).nullable(),
  speedKmh: z.number().nonnegative().nullable(),
  delaySeconds: nullable,
  nextStop: o({ id: stopIdSchema, name: text, estimated: z.boolean() }).nullable(),
  observedAt: t,
});
export const transportVehiclesQuerySchema = o({ lines: transportCsv(opaqueId, 30).optional() });
export const transportVehiclesSchema = o({
  vehicles: z.array(transportVehicleSchema).max(5000),
  lastUpdateAt: t.nullable(),
  ...transportMeta,
});
export const lineParamsSchema = o({ id: opaqueId });
export const transportShapeSchema = o({
  type: z.literal('FeatureCollection'),
  line: transportLineSchema.nullable(),
  features: z.array(
    o({
      type: z.literal('Feature'),
      id: text,
      geometry: o({
        type: z.literal('LineString'),
        coordinates: z
          .array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]))
          .min(2),
      }),
      properties: o({
        lineId: text,
        shapeId: text,
        directionId: text.nullable(),
        headsign: text,
        color: transportColorSchema,
      }),
    }),
  ),
  ...transportMeta,
});
export const stopFiltersSchema = o({
  lineIds: uniqueStrings(opaqueId, 30),
  directionIds: uniqueStrings(opaqueId, 30),
});
export const favouriteStopSchema = transportStopSchema.extend(stopFiltersSchema.shape);
export const favouriteStopUpdateSchema = stopFiltersSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one filter is required.');
export const favouriteStopResponseSchema = o({
  stop: favouriteStopSchema,
  updatedAt: t,
  stale: z.boolean(),
});
export const transportStreamSchemas = {
  'transport.vehicles': o({
    vehicles: z.array(transportVehicleSchema),
    reset: z.boolean(),
    updatedAt: t,
    stale: z.boolean(),
  }),
  'transport.departures': transportDeparturesSchema,
};
export const streamTopicIds = [
  'screen',
  'prices',
  'news',
  'electricity',
  'notifications',
  'device',
  'home',
  'household',
  'calendar',
  'vehicles',
  'departures',
] as const;
export const streamTopicsSchema = transportCsv(z.enum(streamTopicIds), streamTopicIds.length);
export const transportLineCsvSchema = transportCsv(opaqueId, 30);
export const transportStopCsvSchema = transportCsv(stopIdSchema, 10);
export type TransportType = z.infer<typeof transportTypeSchema>;
export type TransportLine = z.infer<typeof transportLineSchema>;
export type TransportVehicle = z.infer<typeof transportVehicleSchema>;
export type TransportDepartures = z.infer<typeof transportDeparturesSchema>;
