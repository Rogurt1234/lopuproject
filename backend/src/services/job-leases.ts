import { randomUUID } from 'node:crypto';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
export async function acquireJobLease(name: string, ttlMs = 900000) {
  const owner = randomUUID(),
    expiresAt = new Date(Date.now() + ttlMs);
  try {
    await databaseWrite(() =>
      db.$transaction(async (tx) => {
        await tx.jobLease.create({ data: { name, owner, expiresAt } });
        await tx.jobRun.updateMany({
          where: { name, status: 'running' },
          data: { status: 'failed', finishedAt: new Date(), error: 'JOB_INTERRUPTED' },
        });
      }),
    );
    return { owner, name };
  } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2002')
      throw error;
  }
  const claimed = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const updated = await tx.jobLease.updateMany({
        where: { name, expiresAt: { lte: new Date() } },
        data: { owner, expiresAt },
      });
      if (updated.count)
        await tx.jobRun.updateMany({
          where: { name, status: 'running' },
          data: { status: 'failed', finishedAt: new Date(), error: 'JOB_INTERRUPTED' },
        });
      return updated;
    }),
  );
  return claimed.count ? { owner, name } : null;
}
export async function renewJobLease(lease: { owner: string; name: string }, ttlMs = 900000) {
  const result = await databaseWrite(() =>
    db.jobLease.updateMany({
      where: { ...lease, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date(Date.now() + ttlMs) },
    }),
  );
  return result.count === 1;
}
export async function releaseJobLease(lease: { owner: string; name: string }) {
  await databaseWrite(() => db.jobLease.deleteMany({ where: lease }));
}
