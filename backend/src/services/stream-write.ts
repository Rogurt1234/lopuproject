import type { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
export const STREAM_COMMIT_LOCK = 0x484f4d4d;
export function appendMessage(data: Prisma.StreamMessageCreateArgs['data']) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${STREAM_COMMIT_LOCK}::integer, 1::integer)`;
      return tx.streamMessage.create({ data });
    },
    { timeout: 10000, maxWait: 10000 },
  );
}
