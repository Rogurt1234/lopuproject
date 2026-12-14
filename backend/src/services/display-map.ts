import sharp from 'sharp';
import { z } from 'zod';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { singleFlight } from './cache.js';
import countries from '../../prisma/data/map-countries.json' with { type: 'json' };

const width = 720,
  height = 360;
const point = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });
const coordinate = (lon: number, lat: number) => [
  ((lon + 180) * width) / 360,
  ((90 - lat) * height) / 180,
];
const boundarySchema = z.object({
  features: z.array(
    z.object({
      geometry: z.discriminatedUnion('type', [
        z.object({
          type: z.literal('Polygon'),
          coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))),
        }),
        z.object({
          type: z.literal('MultiPolygon'),
          coordinates: z.array(z.array(z.array(z.tuple([z.number(), z.number()])))),
        }),
      ]),
    }),
  ),
});
let base: Promise<Buffer> | undefined;
function rasterBase() {
  if (base) return base;
  const { features } = boundarySchema.parse(countries);
  const shape = features.map(({ geometry }) =>
    (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
      .flatMap((polygon) =>
        polygon.map(
          (ring) =>
            ring
              .map(
                ([lon, lat], index) =>
                  `${index ? 'L' : 'M'}${coordinate(lon, lat)
                    .map((value) => value.toFixed(1))
                    .join(',')}`,
              )
              .join('') + 'Z',
        ),
      )
      .join(''),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ccdde6"/><g fill="#f1f0dc" fill-rule="evenodd" stroke="#9caeaa" stroke-width="0.5">${shape.map((data) => `<path d="${data}"/>`).join('')}</g></svg>`;
  base = sharp(Buffer.from(svg))
    .png()
    .toBuffer()
    .catch((error: unknown) => {
      base = undefined;
      throw error;
    });
  return base;
}
const images = new Map<string, Buffer>();
export async function eventRaster(id: string) {
  const row = await db.worldEvent.findUnique({ where: { id }, select: { location: true } });
  const location = point.safeParse(row?.location ?? undefined);
  if (!location.success)
    throw new AppError(404, 'NOT_FOUND', 'No map is available for this event.');
  const [x, y] = coordinate(location.data.lon, location.data.lat).map(Math.round);
  const key = x + ':' + y;
  const existing = images.get(key);
  if (existing) return existing;
  return singleFlight('display-map:' + key, async () => {
    const marker = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><circle cx="${x}" cy="${y}" r="10" fill="#884842" fill-opacity="0.3"/><circle cx="${x}" cy="${y}" r="5" fill="#9d2424" stroke="#fff" stroke-width="2"/></svg>`,
    );
    const bytes = await sharp(await rasterBase())
      .composite([{ input: marker }])
      .png()
      .toBuffer();
    if (images.size >= 24) images.delete(images.keys().next().value!);
    images.set(key, bytes);
    return bytes;
  });
}
