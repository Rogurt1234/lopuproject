import { Prisma } from '@prisma/client';

export async function eraseBroadcastReplay(tx: Prisma.TransactionClient, authorId: string) {
  await tx.$executeRaw`DELETE FROM "StreamMessage" WHERE "type"='device.broadcast' AND "payload"->'broadcast'->>'id' IN (SELECT "id" FROM "AdminBroadcast" WHERE "authorId"=${authorId})`;
}
