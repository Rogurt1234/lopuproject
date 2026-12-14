import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { requireUser } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { feedHealth } from '../services/feed-health.js';
import { getHistoryPage, finishHistoryPage } from '../api/conventions/histories.js';
import { readStorageStats } from '../services/storage-stats.js';
export const operationsRouter = Router({ caseSensitive: true });
operationsRouter.get('/stats/storage', async (_req, res) => {
  res.json(await readStorageStats());
});
operationsRouter.get('/feeds', requireUser, async (req, res) => {
  if (req.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Administrator role required.');
  z.object({}).strict().parse(req.query);
  res.json(await feedHealth());
});
operationsRouter.get('/jobs', requireUser, async (req, res) => {
  if (req.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Administrator role required.');
  const { limit, name, status } = z
    .object({
      limit: z.coerce.number().int().min(1).max(200).default(50),
      name: z
        .string()
        .regex(/^[a-z][a-z0-9-]{0,80}$/)
        .optional(),
      status: z.enum(['running', 'success', 'failed', 'skipped']).optional(),
    })
    .strict()
    .parse(req.query);
  const page = getHistoryPage('GET /admin/jobs'),
    after = page?.after;
  const jobs = await db.jobRun.findMany({
    where: {
      ...(name ? { name } : {}),
      ...(status ? { status } : {}),
      ...(after
        ? {
            OR: [
              { startedAt: { lt: after.time } },
              { startedAt: after.time, id: { lt: after.id } },
            ],
          }
        : {}),
    },
    orderBy: page ? [{ startedAt: 'desc' }, { id: 'desc' }] : { startedAt: 'desc' },
    take: page ? page.pageSize + 1 : limit,
  });
  res.json({
    jobs: finishHistoryPage(page, jobs, (row) => ({ time: row.startedAt, id: row.id })).map(
      (row) => ({
        ...row,
        startedAt: row.startedAt.toISOString(),
        finishedAt: row.finishedAt?.toISOString() ?? null,
      }),
    ),
  });
});
