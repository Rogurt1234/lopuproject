import type { Request } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { capabilityQuerySchema, type CapabilityContext } from '../api/capability-types.js';
import { AppError } from '../lib/errors.js';
import { verifiedFeatureSubject } from './flags/subjects.js';
import type { FeatureSubject } from '../api/feature-types.js';

export async function capabilityContext(
  req: Request,
  query: z.infer<typeof capabilityQuerySchema>,
) {
  const deviceId = query.deviceId ?? req.device?.id;
  if ((deviceId && !req.user && !req.device) || (req.device && deviceId !== req.device.id))
    throw new AppError(
      403,
      'FLAG_CONTEXT_FORBIDDEN',
      'Organisation context requires a verified subject.',
    );
  const device = deviceId
    ? await db.device.findUnique({
        where: { id: deviceId },
        select: { id: true, ownerId: true, generation: true },
      })
    : null;
  if (deviceId && (!device || (req.user && device.ownerId !== req.user.id)))
    throw new AppError(
      403,
      'FLAG_CONTEXT_FORBIDDEN',
      'Organisation context requires a verified subject.',
    );
  const region = query.region ?? 'EE';
  if (!(await db.gazetteerCountry.findUnique({ where: { iso2: region }, select: { iso2: true } })))
    throw new AppError(404, 'COUNTRY_NOT_FOUND', 'Country not found.');
  const subject: FeatureSubject = {
    ...(req.user ? { userId: req.user.id } : {}),
    ...(device ? { deviceId: device.id } : {}),
    ...(query.orgId ? { orgId: query.orgId } : {}),
  };
  const verified = await verifiedFeatureSubject(subject);
  const context: CapabilityContext = {
    kind: req.device ? 'device' : req.user ? 'user' : 'anonymous',
    userId: req.user?.id ?? null,
    deviceId: device?.id ?? null,
    orgId: verified.orgId,
    region,
    regionSource: query.region ? 'request' : 'default',
    paired: device ? Boolean(device.ownerId) : null,
    plan: { id: null, status: 'not_implemented' },
    hardware: { state: 'unknown', lastReportedAt: null, capabilities: null },
  };
  return {
    context,
    subject,
    deviceGeneration: device?.generation ?? null,
    deviceOwnerId: device?.ownerId ?? null,
  };
}
