import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { publicFetch } from '../../lib/public-url.js';
import { AppError } from '../../lib/errors.js';
import { provider, sourceJson } from '../maps/provider.js';
import { cached } from '../cache.js';
import { dailyMeta } from './meta.js';
import { dailyDefinitions } from './definitions.js';
const url = 'https://api.rainviewer.com/public/weather-maps.json';
export const radarDocumentSchema = z.object({
  generated: z.number().int().positive(),
  host: z.literal('https://tilecache.rainviewer.com'),
  radar: z.object({
    past: z
      .array(
        z.object({
          time: z.number().int().positive(),
          path: z.string().regex(/^\/v2\/radar\/[A-Za-z0-9_-]+$/),
        }),
      )
      .max(30),
  }),
});
export async function radarBudget(now = new Date()) {
  const minute = now.toISOString().slice(0, 16),
    definition = dailyDefinitions.find((row) => row[0] === 'radar')!;
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const row = await tx.dataSourceState.upsert({
        where: { id: 'radar' },
        create: {
          id: 'radar',
          name: definition[1],
          attribution: definition[2],
          licenseUrl: definition[3],
        },
        update: {},
      });
      if (row.requestDay === minute && row.requestCount >= 80)
        throw new AppError(503, 'RADAR_RATE_LIMIT', 'Radar budget exhausted; use cached tiles.');
      const changed = await tx.dataSourceState.updateMany({
        where: { id: 'radar', requestDay: row.requestDay, requestCount: row.requestCount },
        data: {
          requestDay: minute,
          requestCount: row.requestDay === minute ? row.requestCount + 1 : 1,
        },
      });
      if (!changed.count)
        throw new AppError(503, 'RADAR_RATE_LIMIT', 'Radar budget busy; retry later.');
    }),
  );
}
export const radarDocument = () =>
  provider('radar', 'daily:radar', 60000, radarDocumentSchema.parse, async () => {
    await radarBudget();
    return radarDocumentSchema.parse(await sourceJson(url));
  });
export async function radar() {
  const result = await radarDocument();
  return {
    frames: (result.data?.radar.past ?? [])
      .map((row) => ({
        time: new Date(row.time * 1000).toISOString(),
        kind: 'observed' as const,
        tileUrl: `/api/v1/weather/radar/tiles/${row.time}/{z}/{x}/{y}.png`,
      }))
      .sort((a, b) => b.time.localeCompare(a.time)),
    bounds: [-180, -85, 180, 85] as const,
    maxZoom: 7 as const,
    forecastAvailable: false as const,
    ...dailyMeta('radar', url, result),
  };
}
export async function radarTile(time: number, zoom: number, x: number, y: number) {
  if (
    ![time, zoom, x, y].every(Number.isInteger) ||
    time < 0 ||
    zoom < 0 ||
    zoom > 7 ||
    x < 0 ||
    y < 0 ||
    x >= 2 ** zoom ||
    y >= 2 ** zoom
  )
    throw new AppError(400, 'INVALID_TILE', 'Invalid radar tile coordinates.');
  const result = await radarDocument(),
    frame = result.data?.radar.past.find((row) => row.time === time);
  if (!frame)
    throw new AppError(
      result.data ? 404 : 503,
      result.data ? 'FRAME_NOT_FOUND' : 'RADAR_UNAVAILABLE',
      'Radar frame unavailable.',
    );
  const tile = await cached(
    `daily:radar-tile:${time}:${zoom}:${x}:${y}`,
    30 * 60000,
    z.string().max(800000).parse,
    async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        await radarBudget();
        try {
          const response = await publicFetch(
            `${result.data!.host}${frame.path}/256/${zoom}/${x}/${y}/2/1_1.png`,
            { maxBytes: 500000, timeoutMs: 5000 },
          );
          if (!response.ok) {
            await response.body?.cancel();
            throw new Error('RADAR_HTTP_' + response.status);
          }
          const bytes = Buffer.from(await response.arrayBuffer());
          if (!bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
            throw new Error('Invalid PNG');
          return bytes.toString('base64');
        } catch (error) {
          if (attempt) throw error;
          await delay(250);
        }
      }
      throw new Error('Radar unavailable');
    },
  );
  return { bytes: Buffer.from(tile.data, 'base64'), stale: result.stale || tile.stale };
}
