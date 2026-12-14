import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp } from './v4-types.js';
import { stopIdSchema } from '../validation.js';
import { transportDepartureSchema, transportDeparturesSchema, transportTypeSchema, transportStopSchema } from './transport-types.js';

const text = z.string();
const coordinates = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const bbox = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const meta = { updatedAt: timestamp, stale: z.boolean() };
export const addressHit = o({
  id: text, label: text, lat: z.number(), lon: z.number(),
  municipality: text.nullable(),
});
const searchStop = o({
  id: stopIdSchema, name: text, code: text.nullable(), lat: z.number(), lon: z.number(),
});
const attribution = o({ name: text, licenseUrl: z.url() });
export const geoQuery = o({ q: text.trim().min(4).max(120) });
export const geoResults = o({
  addresses: z.array(addressHit).max(10), places: z.array(addressHit).max(10),
  stops: z.array(searchStop).max(10), addressAvailable: z.boolean(),
  attribution: attribution.nullable(), ...meta,
});
export const reverseGeoQuery = o({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});
export const reverseGeoResult = o({
  address: addressHit.nullable(), available: z.boolean(), attribution, ...meta,
});
export const stopViewportQuery = o({
  bbox: text.max(140),
  zoom: z.coerce.number().int().min(0).max(22),
});
export const stopViewport = o({
  type: z.literal('FeatureCollection'), bbox,
  features: z.array(o({
    type: z.literal('Feature'), id: text,
    geometry: o({ type: z.literal('Point'), coordinates }),
    properties: z.discriminatedUnion('kind', [
      o({ kind: z.literal('cluster'), count: z.number().int().min(2) }),
      o({ kind: z.literal('stop'), stopId: stopIdSchema, name: text, code: text.nullable() }),
    ]),
  })).max(500),
  truncated: z.boolean(), ...meta,
});
const direction = o({ id: text, label: text, bearingDegrees: z.number().min(0).lt(360).nullable() });
export const stopDetails = o({
  stop: transportStopSchema,
  lines: z.array(o({
    id: text, label: text, mode: transportTypeSchema, destinations: z.array(text),
    directions: z.array(direction), departures: z.array(transportDepartureSchema).max(3),
  })),
  walking: transportDeparturesSchema.shape.stops.element.shape.walking.nullable(),
  ...meta,
});
export const lineFilterId = z.string().regex(/^[A-Za-z0-9._:-]{1,150}$/);
export const stopFavourite = o({
  stopId: stopIdSchema,
  lineId: lineFilterId.optional(),
  direction: z.union([z.literal(0), z.literal(1)]).optional(),
});
export const orderedFavourites = o({
  favourites: z.array(stopFavourite).max(25)
    .refine((value) => new Set(value.map(({ stopId }) => stopId)).size === value.length, 'Duplicate stops'),
});
export const estoniaBasemap = o({
  id: z.literal('estonia-osm'), format: z.literal('pmtiles'),
  url: text, bounds: bbox, minZoom: z.number(), maxZoom: z.number(),
  bytes: z.number().int().positive().nullable(), sha256: text.nullable(),
  available: z.boolean(), attribution: text, licenseUrl: z.url(), ...meta,
});
export const estoniaArchiveQuery = o({ v: text.regex(/^[a-f0-9]{64}$/).optional() });

export const stopPickerEndpoints: Endpoint[] = [
  { method: 'get', path: '/map/estonia', response: estoniaBasemap },
  { method: 'get', path: '/map/estonia.pmtiles', query: estoniaArchiveQuery, binary: 'application/vnd.pmtiles' },
  { method: 'get', path: '/geo/search', auth: true, query: geoQuery, response: geoResults },
  { method: 'get', path: '/geo/reverse', auth: true, query: reverseGeoQuery, response: reverseGeoResult },
  { method: 'get', path: '/remote/:deviceId/geo/search', query: geoQuery, response: geoResults },
  { method: 'get', path: '/transport/stops/viewport', query: stopViewportQuery, response: stopViewport },
  { method: 'get', path: '/transport/stops/:id', params: o({ id: stopIdSchema }), response: stopDetails },
  { method: 'get', path: '/me/transport/favourites', auth: true, response: orderedFavourites },
  { method: 'put', path: '/me/transport/favourites', auth: true, body: orderedFavourites, response: orderedFavourites },
];
