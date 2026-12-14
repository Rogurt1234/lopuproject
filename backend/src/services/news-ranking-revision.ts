import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';

const origin = () => 'real' as const;
const payload = z
  .object({ version: z.literal(1), origin: z.enum(['real', 'fixture']), token: z.uuid() })
  .strict();
const key = () => 'news:ranking-revision:v1:' + origin();

export async function newsRankingRevision() {
  const row = await db.apiCache.findUnique({ where: { key: key() } }),
    parsed = payload.safeParse(row?.payload);
  return {
    origin: origin(),
    token:
      row?.origin === origin() && parsed.success && parsed.data.origin === origin()
        ? parsed.data.token
        : 'initial',
  };
}
export async function invalidateNewsRankings(tx: Prisma.TransactionClient) {
  const now = new Date(),
    value = payload.parse({ version: 1, origin: origin(), token: randomUUID() }),
    data = {
      payload: value,
      origin: origin(),
      fetchedAt: now,
      expiresAt: new Date(+now + 30 * 86400000),
    };
  await tx.apiCache.upsert({
    where: { key: key() },
    create: { key: key(), ...data },
    update: data,
  });
  return value.token;
}
