import { createHash, randomUUID } from 'node:crypto';
import { isIP, BlockList } from 'node:net';
import type { HomeIntegration, HomeAction, Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { publicDestination } from '../lib/public-url.js';
import {
  homeIntegrationSchema,
  homeActionSchema,
  homeEntitySchema,
  haInputSchema,
  shellyInputSchema,
} from '../api/home-types.js';
import {
  openIntegration,
  sealIntegration,
  integrationEncryptionAvailable,
} from './integration-crypto.js';
import { homeRequestSchema, type HomeRequest } from './home-provider.js';
import { acquireJobLease, releaseJobLease } from './job-leases.js';
export const homeMeta = () => ({ updatedAt: new Date().toISOString(), stale: false });
const settingsSchema = z.object({
  indoorTemperatureEntityId: z.string().nullable().default(null),
  indoorHumidityEntityId: z.string().nullable().default(null),
});
async function disableTarget(tx: Prisma.TransactionClient, id: string) {
  await tx.automationRule.updateMany({ where: { integrationId: id }, data: { enabled: false } });
  await tx.homeAction.updateMany({
    where: { integrationId: id, status: { in: ['queued', 'running'] } },
    data: {
      status: 'expired',
      request: '',
      error: 'HOME_CONNECTION_CHANGED',
      finishedAt: new Date(),
    },
  });
  await tx.automationAction.updateMany({
    where: { rule: { integrationId: id }, status: 'queued' },
    data: { status: 'cancelled', finishedAt: new Date() },
  });
}
export const homeOrigin = () => (config.NODE_ENV === 'test' ? {} : { origin: 'real' });
export function integrationDto(row: HomeIntegration) {
  const settings = settingsSchema.parse(row.config);
  return homeIntegrationSchema.parse({
    id: row.id,
    kind: row.kind,
    name: row.name,
    transport: row.transport,
    url: row.url,
    deviceId: row.deviceId,
    connected:
      row.connected && Boolean(row.lastSuccessAt && +row.lastSuccessAt > Date.now() - 90000),
    automationReady: row.automationReady,
    indoorTemperatureEntityId: settings.indoorTemperatureEntityId,
    indoorHumidityEntityId: settings.indoorHumidityEntityId,
    lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}
export function homeActionDto(row: HomeAction) {
  return homeActionSchema.parse({
    id: row.id,
    integrationId: row.integrationId,
    entityId: row.entityId,
    kind: row.kind,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    error: row.error,
    result: row.result ?? null,
  });
}
export async function ownedIntegration(userId: string, id: string) {
  const row = await db.homeIntegration.findFirst({ where: { id, userId, ...homeOrigin() } });
  if (!row) throw new AppError(404, 'HOME_INTEGRATION_NOT_FOUND', 'Integration not found.');
  return row;
}
export async function ownHa(userId: string) {
  return db.homeIntegration.findFirst({
    where: { userId, kind: 'homeassistant', ...homeOrigin() },
  });
}
async function bridge(userId: string, id: string) {
  const device = await db.device.findFirst({ where: { id, ownerId: userId } });
  if (!device)
    throw new AppError(404, 'DEVICE_NOT_FOUND', 'Pair a display owned by this account first.');
  return device;
}
const lan = new BlockList();
lan.addSubnet('10.0.0.0', 8);
lan.addSubnet('172.16.0.0', 12);
lan.addSubnet('192.168.0.0', 16);
export function privateHomeAddress(value: string) {
  return isIP(value) === 4
    ? lan.check(value, 'ipv4')
    : isIP(value) === 6 && /^f[cd][a-f0-9]{2}:/i.test(value);
}
export async function homeUrl(
  value: string,
  transport: 'public' | 'agent',
  kind: 'homeassistant' | 'shelly',
) {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (!url.pathname.endsWith('/') && url.pathname !== '/')
  )
    throw new AppError(
      400,
      'HOME_URL_INVALID',
      'Use a base URL without credentials, query strings or fragments.',
    );
  if (transport === 'public') {
    if (url.protocol !== 'https:')
      throw new AppError(
        400,
        'HOME_HTTPS_REQUIRED',
        'Public Home Assistant connections require HTTPS.',
      );
    try {
      await publicDestination(url.href, AbortSignal.timeout(4000));
    } catch {
      throw new AppError(
        400,
        'HOME_PUBLIC_URL_REQUIRED',
        'Use a public HTTPS origin, or select an owned device bridge for LAN access.',
      );
    }
  } else {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (
      (url.port &&
        !['80', '443', ...(kind === 'homeassistant' ? ['8123'] : [])].includes(url.port)) ||
      (isIP(host) && !privateHomeAddress(host)) ||
      host === 'localhost' ||
      host.endsWith('.localhost')
    )
      throw new AppError(
        400,
        'HOME_LAN_URL_REQUIRED',
        'The bridge requires a private LAN destination and a supported port.',
      );
  }
  if (kind === 'shelly' && url.pathname !== '/')
    throw new AppError(400, 'HOME_URL_INVALID', 'Shelly uses its device origin without a path.');
  return url.href;
}
export function integrationRequest(
  row: HomeIntegration,
  operation: HomeRequest['operation'] = 'refresh',
  extra: Partial<HomeRequest> = {},
) {
  const secret = z
      .object({ value: z.string().nullable() })
      .parse(openIntegration(row.secret, `home:${row.userId}:${row.id}`)).value,
    settings = settingsSchema.parse(row.config);
  return homeRequestSchema.parse({
    kind: row.kind,
    operation,
    url: row.url,
    secret,
    entityId: null,
    on: null,
    temperatureC: null,
    maxRuntimeSeconds: null,
    preferred: [settings.indoorTemperatureEntityId, settings.indoorHumidityEntityId].filter(
      (v): v is string => Boolean(v),
    ),
    ...extra,
  });
}
export async function queueHomeAction(
  userId: string,
  row: HomeIntegration | null,
  request: HomeRequest,
  requestKey: string,
  expiresAt = new Date(Date.now() + 120000),
  deviceId?: string,
  inputHash?: string,
) {
  await assertHomeRequestAllowed(
    request,
    userId,
    deviceId ?? (row?.transport === 'agent' ? row.deviceId : null),
  );
  const id = randomUUID(),
    key = userId + ':' + requestKey,
    hash = inputHash ?? createHash('sha256').update(JSON.stringify(request)).digest('hex'),
    existing = await db.homeAction.findUnique({ where: { requestKey: key } });
  if (existing) {
    if (existing.requestHash !== hash)
      throw new AppError(
        409,
        'IDEMPOTENCY_CONFLICT',
        'This request id was used for different input.',
      );
    return existing;
  }
  const targetId = deviceId ?? (row?.transport === 'agent' ? row.deviceId : null),
    target = targetId ? await bridge(userId, targetId) : null;
  return databaseWrite(() =>
    db.homeAction.create({
      data: {
        id,
        userId,
        integrationId: row?.id ?? null,
        entityId: request.entityId,
        deviceId: target?.id ?? null,
        generation: target?.generation ?? null,
        kind:
          request.operation === 'discover'
            ? 'discover'
            : request.operation === 'temperature'
              ? 'temperature'
              : request.operation === 'refresh'
                ? 'refresh'
                : 'switch',
        requestKey: key,
        requestHash: hash,
        priority:
          request.operation === 'discover'
            ? 3
            : request.operation === 'refresh'
              ? 2
              : request.on === false
                ? 0
                : 1,
        request: sealIntegration(request, `home-action:${userId}:${id}`),
        expiresAt,
      },
    }),
  );
}
async function connectHaUnlocked(userId: string, input: z.input<typeof haInputSchema>) {
  await (await import('./flags/index.js')).assertUserFeature('integration.smart-home', userId);
  const body = haInputSchema.parse(input),
    existing = await ownHa(userId),
    url = await homeUrl(body.url, body.transport, 'homeassistant');
  if (!integrationEncryptionAvailable())
    throw new AppError(
      503,
      'ENCRYPTION_NOT_CONFIGURED',
      'Configure the integration encryption key first.',
    );
  if ((!existing || url !== existing.url) && !body.token)
    throw new AppError(400, 'HOME_TOKEN_REQUIRED', 'A token is required for a new instance URL.');
  if (body.transport === 'agent' && !body.deviceId)
    throw new AppError(400, 'HOME_DEVICE_REQUIRED', 'Choose an owned device bridge.');
  if (body.transport === 'agent') await bridge(userId, body.deviceId!);
  const id = existing?.id ?? randomUUID(),
    value = body.token ?? integrationRequest(existing!).secret,
    previous = existing ? settingsSchema.parse(existing.config) : settingsSchema.parse({}),
    settings = {
      indoorTemperatureEntityId:
        body.indoorTemperatureEntityId === undefined
          ? previous.indoorTemperatureEntityId
          : body.indoorTemperatureEntityId,
      indoorHumidityEntityId:
        body.indoorHumidityEntityId === undefined
          ? previous.indoorHumidityEntityId
          : body.indoorHumidityEntityId,
    },
    data = {
      name: body.name ?? existing?.name ?? 'Home Assistant',
      transport: body.transport,
      url,
      deviceId: body.transport === 'agent' ? body.deviceId : null,
      secret: sealIntegration({ value }, `home:${userId}:${id}`),
      config: settings,
      connected: false,
      lastError: null,
    };
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (
        existing &&
        (existing.url !== url ||
          existing.transport !== body.transport ||
          existing.deviceId !== data.deviceId)
      ) {
        await disableTarget(tx, id);
      }
      return tx.homeIntegration.upsert({
        where: { key: 'ha:' + userId },
        create: {
          ...data,
          id,
          userId,
          key: 'ha:' + userId,
          kind: 'homeassistant',
          origin: 'real',
        },
        update: data,
      });
    }),
  );
  const action = await queueHomeAction(
    userId,
    row,
    integrationRequest(row),
    'connect:' + randomUUID(),
  );
  return { integration: integrationDto(row), action: homeActionDto(action), ...homeMeta() };
}
async function connectShellyUnlocked(userId: string, input: z.input<typeof shellyInputSchema>) {
  await (await import('./flags/index.js')).assertUserFeature('integration.smart-home', userId);
  const body = shellyInputSchema.parse(input);
  await bridge(userId, body.deviceId);
  const url = await homeUrl(body.url, 'agent', 'shelly'),
    key = 'shelly:' + userId + ':' + createHash('sha256').update(url).digest('hex'),
    old = await db.homeIntegration.findUnique({ where: { key } }),
    id = old?.id ?? randomUUID();
  const data = {
    deviceId: body.deviceId,
    name: body.name,
    url,
    secret: sealIntegration(
      {
        value:
          body.password === undefined && old
            ? integrationRequest(old).secret
            : body.password || null,
      },
      `home:${userId}:${id}`,
    ),
    config: settingsSchema.parse({}),
    connected: false,
    lastError: null,
  };
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (old && old.deviceId !== body.deviceId) await disableTarget(tx, id);
      return tx.homeIntegration.upsert({
        where: { key },
        create: {
          ...data,
          id,
          userId,
          key,
          kind: 'shelly',
          transport: 'agent',
          origin: 'real',
        },
        update: data,
      });
    }),
  );
  const action = await queueHomeAction(
    userId,
    row,
    integrationRequest(row),
    'connect:' + randomUUID(),
  );
  return { integration: integrationDto(row), action: homeActionDto(action), ...homeMeta() };
}
export async function integrationEntities(row: HomeIntegration) {
  await (await import('./flags/index.js')).assertFeatureRule('integration.smart-home');
  await (
    await import('./flags/index.js')
  ).assertFeatureRule('integration.smart-home', { userId: row.userId });
  const fresh = integrationDto(row).connected,
    items = (
      await db.homeEntity.findMany({
        where: { integrationId: row.id },
        orderBy: { entityId: 'asc' },
      })
    ).map((record) =>
      homeEntitySchema.parse({ ...(record.data as Prisma.JsonObject), stale: !fresh }),
    );
  return {
    items,
    truncated: row.truncated,
    available: fresh && items.some((v) => v.available),
    updatedAt: row.lastSuccessAt?.toISOString() ?? row.createdAt.toISOString(),
    stale: !fresh && items.length > 0,
  };
}
export async function assertHomeRequestAllowed(
  request: HomeRequest,
  userId: string,
  deviceId?: string | null,
) {
  if (request.operation === 'switch' && request.on === false) return;
  await (
    await import('./flags/index.js')
  ).assertFeatureRule('integration.smart-home', { userId, ...(deviceId ? { deviceId } : {}) });
}

async function connectLocked<T>(userId: string, work: () => Promise<T>) {
  const lease = await acquireJobLease('home-connect:' + userId, 15000);
  if (!lease)
    throw new AppError(409, 'HOME_CONNECT_BUSY', 'Another integration change is in progress.');
  try {
    return await work();
  } finally {
    await releaseJobLease(lease).catch(() => undefined);
  }
}
export const connectHa = (userId: string, input: z.input<typeof haInputSchema>) =>
  connectLocked(userId, () => connectHaUnlocked(userId, input));
export const connectShelly = (userId: string, input: z.input<typeof shellyInputSchema>) =>
  connectLocked(userId, () => connectShellyUnlocked(userId, input));
