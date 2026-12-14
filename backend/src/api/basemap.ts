import { z } from 'zod';
import type { Endpoint } from './schemas.js';
const o = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
export const basemapInfoSchema = o({
  id: z.literal('natural-earth'),
  format: z.literal('pmtiles'),
  url: z.literal('/api/v1/map/world.pmtiles'),
  styleUrl: z.literal('/api/v1/map/style.json'),
  minZoom: z.literal(0),
  maxZoom: z.literal(5),
  bounds: z.tuple([z.literal(-180), z.literal(-85), z.literal(180), z.literal(85)]),
  attribution: z.literal('Made with Natural Earth'),
  licenseUrl: z.literal('https://www.naturalearthdata.com/about/terms-of-use/'),
  updatedAt: z.iso.datetime(),
  stale: z.literal(false),
});
export const basemapStyleSchema = o({
  version: z.literal(8),
  name: z.literal('Hommik offline world'),
  sources: o({
    countries: o({
      type: z.literal('vector'),
      tiles: z.tuple([z.literal('/api/v1/map/tiles/{z}/{x}/{y}.mvt')]),
      minzoom: z.literal(0),
      maxzoom: z.literal(5),
      attribution: z.literal('Made with Natural Earth'),
    }),
  }),
  layers: z.tuple([
    o({
      id: z.literal('ocean'),
      type: z.literal('background'),
      paint: o({ 'background-color': z.literal('#dce8ee') }),
    }),
    o({
      id: z.literal('land'),
      type: z.literal('fill'),
      source: z.literal('countries'),
      'source-layer': z.literal('countries'),
      paint: o({ 'fill-color': z.literal('#edf0e7') }),
    }),
    o({
      id: z.literal('borders'),
      type: z.literal('line'),
      source: z.literal('countries'),
      'source-layer': z.literal('countries'),
      paint: o({ 'line-color': z.literal('#9aa99e'), 'line-width': z.literal(0.6) }),
    }),
  ]),
});
export const basemapEndpoints: Endpoint[] = [
  { method: 'get', path: '/map/basemap', response: basemapInfoSchema },
  { method: 'get', path: '/map/style.json', response: basemapStyleSchema },
  { method: 'get', path: '/map/world.pmtiles', binary: 'application/vnd.pmtiles' },
  { method: 'get', path: '/map/tiles/:z/:x/:y.mvt', binary: 'application/vnd.mapbox-vector-tile' },
];
