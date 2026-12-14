import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { db } from '../db/client.js';
import { dayRange } from '../lib/time.js';
import { config } from '../config.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { lifecycle } from '../services/readiness.js';
import { renderMetrics } from '../services/metrics.js';
import { streamClientCount } from '../services/stream.js';
import { circuitStatus } from '../lib/circuit.js';
import { checkDatabaseReadiness, databaseReadiness } from '../services/database-readiness.js';
export const observabilityRouter = Router({ caseSensitive: true }),
  adminStatusRouter = Router({ caseSensitive: true });
const connectedDevices = () =>
  db.device.count({
    where: { ownerId: { not: null }, lastSeenAt: { gte: new Date(Date.now() - 600000) } },
  });
observabilityRouter.get('/live', (_req, res) =>
  res.json({ status: 'ok', uptimeSeconds: process.uptime() }),
);
observabilityRouter.get(['/ready', '/health/ready'], async (_req, res) => {
  if (!lifecycle.ready || lifecycle.draining) {
    res
      .status(503)
      .json({ status: 'not-ready', reason: lifecycle.draining ? 'draining' : 'starting' });
    return;
  }
  try {
    if (!(await checkDatabaseReadiness())) {
      res.status(503).json({
        status: 'not-ready',
        reason: databaseReadiness.reason === 'MIGRATIONS_PENDING' ? 'migrations' : 'database',
      });
      return;
    }
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'not-ready', reason: 'database' });
  }
});
observabilityRouter.get('/health/startup', async (_req, res) => {
  if (!lifecycle.ready || lifecycle.draining) return res.sendStatus(503);
  const { start, end } = dayRange('today');
  const [article, price] = await Promise.all([
    db.article.findFirst({ where: { origin: 'real' }, select: { id: true } }),
    db.electricityPrice.findFirst({
      where: { area: 'ee', from: { gte: start, lt: end } },
      select: { id: true },
    }),
  ]);
  res
    .set('Cache-Control', 'no-store')
    .json({ news: Boolean(article), electricity: Boolean(price) });
});
observabilityRouter.get('/metrics', authenticate, async (req, res) => {
  const actual = req.get('authorization') ?? '',
    expected = 'Bearer ' + config.METRICS_TOKEN;
  const allowed =
    config.METRICS_TOKEN.length >= 32 &&
    Buffer.byteLength(actual) === Buffer.byteLength(expected) &&
    timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  if (!allowed && (req.get('authorization') || req.role !== 'admin'))
    throw new AppError(403, 'METRICS_FORBIDDEN', 'Metrics authentication required.');
  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8').send(
    renderMetrics({
      sseClients: streamClientCount(),
      connectedDevices: await connectedDevices(),
    }),
  );
});
adminStatusRouter.use(['/status', '/dead-letters'], (req, _res, next) => {
  if (req.role !== 'admin')
    throw new AppError(
      req.user ? 403 : 401,
      req.user ? 'FORBIDDEN' : 'AUTH_REQUIRED',
      'Administrator role required.',
    );
  next();
});
adminStatusRouter.get('/status', async (_req, res) => {
  const [deviceCount, deadLetterCount, locks, jobs] = await Promise.all([
    connectedDevices(),
    db.fetchFailure.count(),
    db.jobLease.findMany({
      where: { expiresAt: { gt: new Date() } },
      select: { name: true, expiresAt: true },
    }),
    db.jobRun.findMany({ take: 25, orderBy: { startedAt: 'desc' } }),
  ]);
  res.json({
    version: '8.0.0',
    node: process.version,
    uptimeSeconds: process.uptime(),
    ...lifecycle,
    sseClients: streamClientCount(),
    connectedDevices: deviceCount,
    deadLetterCount,
    locks: locks.map((l) => ({ ...l, expiresAt: l.expiresAt.toISOString() })),
    circuits: circuitStatus(),
    jobs: jobs.map((j) => ({
      ...j,
      startedAt: j.startedAt.toISOString(),
      finishedAt: j.finishedAt?.toISOString() ?? null,
    })),
    updatedAt: new Date().toISOString(),
    stale: false,
  });
});
adminStatusRouter.get('/dead-letters', async (req, res) => {
  const limit = Number(req.query.limit ?? 50),
    cursor = req.query.cursor
      ? await db.fetchFailure.findUnique({ where: { id: String(req.query.cursor) } })
      : null;
  if (req.query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown failure cursor.');
  const rows = await db.fetchFailure.findMany({
    where: cursor
      ? {
          OR: [
            { lastFailedAt: { lt: cursor.lastFailedAt } },
            { lastFailedAt: cursor.lastFailedAt, id: { lt: cursor.id } },
          ],
        }
      : {},
    orderBy: [{ lastFailedAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  res.json({
    items: rows.slice(0, limit).map(({ fingerprint: _, ...row }) => ({
      ...row,
      firstFailedAt: row.firstFailedAt.toISOString(),
      lastFailedAt: row.lastFailedAt.toISOString(),
    })),
    nextCursor: rows.length > limit ? rows[limit - 1]!.id : null,
    updatedAt: new Date().toISOString(),
    stale: false,
  });
});
