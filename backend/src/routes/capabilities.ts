import { Router } from 'express';
import {
  capabilityQuerySchema,
  capabilitiesSchema,
  type CapabilityLimits,
} from '../api/capability-types.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { requestUiLocale } from '../lib/ui-locale.js';
import { dataOrigin } from '../lib/data.js';
import { AppError } from '../lib/errors.js';
import { capabilityContext } from '../services/capability-context.js';
import { capabilityInventory } from '../services/capability-inventory.js';
import { capabilityPage } from '../services/capability-page.js';
import { flagCatalog } from '../services/admin/flag-catalog.js';
import { effectiveFeatures } from '../services/flags/index.js';
import { licensedMarketMode, marketEntitlementError } from '../services/market-policy.js';
import { integrationEncryptionAvailable } from '../services/integration-crypto.js';
import { imageInputTypes, imageRequestLimit } from '../api/image-types.js';

export const capabilityRouter = Router({ caseSensitive: true });
capabilityRouter.get('/capabilities', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.vary('Authorization').vary('Cookie').vary('Accept-Language');
  const query = capabilityQuerySchema.parse(req.query);
  const { context, subject, deviceGeneration, deviceOwnerId } = await capabilityContext(req, query);
  const [effective, home] = await Promise.all([
    effectiveFeatures(subject),
    req.user
      ? db.homeIntegration.findFirst({
          where: { userId: req.user.id, connected: true, automationReady: true, ...dataOrigin() },
          select: { id: true },
        })
      : null,
  ]);
  const scope = context.kind === 'anonymous' ? 'ip' : context.kind;
  const limits: CapabilityLimits = {
    maxDevices: { state: 'unlimited', value: null, unit: 'devices' },
    photoStorage:
      integrationEncryptionAvailable() && config.IMAGE_UPLOADS_ENABLED && context.kind === 'user'
        ? { state: 'limited', value: config.IMAGE_STORAGE_BYTES, unit: 'bytes' }
        : { state: 'unavailable', value: 0, unit: 'bytes' },
    imageUpload: {
      maxDecodedBytes: config.IMAGE_MAX_UPLOAD_BYTES,
      maxRequestBytes: imageRequestLimit(config.IMAGE_MAX_UPLOAD_BYTES),
      maxImages: config.IMAGE_MAX_ASSETS,
      contentTypes: [...imageInputTypes],
    },
    apiRate: {
      maxRequests: scope === 'ip' ? config.API_RATE_LIMIT : config.USER_RATE_LIMIT,
      windowSeconds: 900,
      scope,
    },
    writeRate: { maxRequests: config.WRITE_RATE_LIMIT, windowSeconds: 60, scope },
    requestBodyBytes: 65536,
  };
  const missingConfiguration = new Map(
    flagCatalog().keys.map((entry) => [
      entry.key,
      entry.prerequisites.filter((key) => {
        const value = config[key as keyof typeof config];
        return value === undefined || value === '' || value === false;
      }),
    ]),
  );
  missingConfiguration.set('images.storage', [
    ...(!integrationEncryptionAvailable() ? ['INTEGRATIONS_KEY'] : []),
    ...(!config.IMAGE_UPLOADS_ENABLED ? ['IMAGE_UPLOADS_ENABLED'] : []),
  ]);
  missingConfiguration.set(
    'images.display',
    !integrationEncryptionAvailable() ? ['INTEGRATIONS_KEY'] : [],
  );
  missingConfiguration.set(
    'diagnostics.client-errors',
    config.CLIENT_ERRORS_ENABLED ? [] : ['CLIENT_ERRORS_ENABLED'],
  );
  const items = capabilityInventory({
    flags: effective.flags,
    context,
    locale: requestUiLocale(req, res),
    role: req.role,
    homeReady: Boolean(home),
    licensedMarkets: licensedMarketMode(),
    marketEntitlement: marketEntitlementError(),
    missingConfiguration,
  });
  if (context.deviceId) {
    const current = await db.device.findUnique({
      where: { id: context.deviceId },
      select: { generation: true, ownerId: true },
    });
    if (!current || current.generation !== deviceGeneration || current.ownerId !== deviceOwnerId)
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    res.set('X-Hommik-Generation', String(deviceGeneration));
  }
  res.json(
    capabilitiesSchema.parse({
      context,
      ...capabilityPage(
        items,
        req,
        res,
        { ...query, pageSize: query.pageSize ?? 50 },
        { context, limits, deviceGeneration },
      ),
      limits,
      updatedAt: new Date().toISOString(),
      stale: effective.stale,
      source: {
        id: 'hommik:capabilities',
        type: 'derived',
        observedAt: effective.updatedAt,
      },
    }),
  );
});
