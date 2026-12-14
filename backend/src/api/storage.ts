import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp } from './v4-types.js';

const bytes = z.number().safe().int().nonnegative();
const growth = z.number().safe().int().nullable();
export const storageFiles = o({
  worldPmtilesBytes: bytes,
  estoniaPmtilesBytes: bytes,
  gtfsZipDiskBytes: bytes,
  gtfsSourceZipBytes: bytes.nullable(),
  imageCacheBytes: bytes,
});
export const storageStats = o({
  measuredAt: timestamp,
  files: storageFiles,
  postgres: o({
    totalBytes: bytes,
    tables: z.array(o({ name: z.string(), bytes, weeklyGrowthBytes: growth })),
  }),
  weeklyGrowth: o({
    baselineAt: timestamp.nullable(),
    postgresBytes: growth,
    filesBytes: growth,
    imageCacheBytes: growth,
  }),
});
export const storageEndpoints: Endpoint[] = [
  { method: 'get', path: '/admin/stats/storage', admin: true, response: storageStats },
];
