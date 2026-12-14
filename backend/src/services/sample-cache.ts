import { db } from '../db/client.js';
import { config } from '../config.js';
import type { z } from 'zod';
export async function sampleCache(key: string, prefix = false, schema?: z.ZodType) {
  const row = await db.apiCache.findFirst({
    where: {
      key: prefix ? { startsWith: key } : key,
      ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
    },
    orderBy: { fetchedAt: 'desc' },
  });
  return row && (!schema || schema.safeParse(row.payload).success) ? row : null;
}
