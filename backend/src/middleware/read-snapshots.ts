import type { RequestHandler } from 'express';
import { createHash } from 'node:crypto';
import { effectiveFeatures } from '../services/flags/index.js';
import { onFlagInvalidation } from '../services/flags/store.js';
import { marketPolicyId } from '../services/market-policy.js';
import { requestContext } from '../lib/request-context.js';
import { requestUiLocale } from '../lib/ui-locale.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import {
  getReadSnapshot,
  storeReadSnapshot,
  readSnapshotGeneration,
  invalidateReadSnapshots,
} from '../services/read-snapshots.js';
onFlagInvalidation(() => invalidateReadSnapshots());
const allowed =
  /^\/(?:screen|dashboard|electricity\/now-summary|markets\/(?:heatmap|movers)|signals\/(?:central-banks|macro|euribor|commodities)|layers\/[a-z-]+|admin\/(?:forecast|data-quality))$/;
export const readSnapshots: RequestHandler = async (req, res, next) => {
  const ownerId = req.user?.id ?? req.device?.ownerId;
  if (
    req.method !== 'GET' ||
    !ownerId ||
    !allowed.test(req.path) ||
    (req.path.startsWith('/admin/') && req.role !== 'admin')
  )
    return next();
  const context = requestContext.getStore(),
    flags = await effectiveFeatures(context?.featureSubject ?? { userId: ownerId });
  const key = createHash('sha256')
    .update(
      JSON.stringify([
        ownerId,
        req.device?.id,
        req.device?.generation,
        req.role,
        res.locals.preferencesRevision,
        res.locals.formatDocument,
        marketPolicyId(),
        config.EURIBOR_REDISPLAY_APPROVED,
        config.OPENSKY_LICENSED,
        flags.flags.map((row) => [row.key, row.available, row.revision]),
        req.originalUrl,
        req.get('Accept'),
        requestUiLocale(req, res),
        context?.calendar,
        null,
      ]),
    )
    .digest('hex');
  const cached = getReadSnapshot(key);
  if (cached) {
    if (req.device) {
      const current = await db.device.findUnique({
        where: { id: req.device.id },
        select: { ownerId: true, generation: true },
      });
      if (
        !current ||
        current.ownerId !== req.device.ownerId ||
        current.generation !== req.device.generation
      )
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    }
    for (const [name, value] of Object.entries(cached.headers)) res.set(name, value);
    res.set('X-Hommik-Cache', 'HIT');
    res.send(cached.body);
    return;
  }
  res.set('X-Hommik-Cache', 'MISS');
  const send = res.send.bind(res),
    startedGeneration = readSnapshotGeneration(ownerId);
  res.send = (body: unknown) => {
    if (
      res.statusCode === 200 &&
      typeof body === 'string' &&
      String(res.getHeader('Content-Type')).includes('json')
    ) {
      const headers: Record<string, string> = {};
      for (const name of [
        'Content-Type',
        'Content-Language',
        'Cache-Control',
        'X-Hommik-Updated-At',
        'X-Hommik-Stale',
      ]) {
        const value = res.getHeader(name);
        if (typeof value === 'string') headers[name] = value;
      }
      storeReadSnapshot(key, ownerId, body, headers, startedGeneration);
    }
    return send(body);
  };
  next();
};
