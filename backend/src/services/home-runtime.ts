import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Device, HomeAction, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { homeCommandSchema, homeCommandResultSchema, homeResultSchema } from '../api/home-types.js';
import { openIntegration } from './integration-crypto.js';
import { homeRequestSchema, executePublicHome } from './home-provider.js';
import {
  homeOrigin,
  homeMeta,
  integrationRequest,
  queueHomeAction,
  assertHomeRequestAllowed,
} from './home-connections.js';
import { haEntities, shellyEntities } from './home-entities.js';
import { publishStream, publishDeviceStream } from './stream.js';
import { recordOperationFailure } from '../lib/circuit.js';
import { sampleHomeEnergy } from './home-energy.js';

const pending = ['queued', 'running'];
export const decryptHomeAction = (row: HomeAction) =>
  homeRequestSchema.parse(openIntegration(row.request, `home-action:${row.userId}:${row.id}`));
const safeCode = (error: unknown) =>
  error instanceof AppError && error.code === 'FEATURE_DISABLED'
    ? 'HOME_FEATURE_DISABLED'
    : error instanceof AppError && /^HOME_[A-Z_]{1,55}$/.test(error.code)
      ? error.code
      : 'HOME_PROVIDER_UNAVAILABLE';

async function claim(where: Prisma.HomeActionWhereInput, device?: Device) {
  const now = new Date(),
    claimToken = randomUUID();
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (
        device &&
        !(await tx.device.findFirst({
          where: { id: device.id, ownerId: device.ownerId, generation: device.generation },
        }))
      )
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      const row = await tx.homeAction.findFirst({
        where: {
          AND: [where],
          expiresAt: { gt: now },
          nextAttemptAt: { lte: now },
          attempts: { lt: 3 },
          OR: [{ status: 'queued' }, { status: 'running', leaseUntil: { lte: now } }],
        },
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      });
      if (!row) return null;
      if (
        device &&
        !(
          await tx.device.updateMany({
            where: { id: device.id, ownerId: device.ownerId, generation: device.generation },
            data: { generation: device.generation },
          })
        ).count
      )
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      const result = await tx.homeAction.updateMany({
        where: { id: row.id, status: row.status, claimToken: row.claimToken },
        data: {
          status: 'running',
          claimToken,
          leaseUntil: new Date(+now + 60000),
          attempts: { increment: 1 },
        },
      });
      return result.count
        ? {
            ...row,
            status: 'running',
            claimToken,
            leaseUntil: new Date(+now + 60000),
            attempts: row.attempts + 1,
          }
        : null;
    }),
  );
}
export async function claimHomeCommands(device: Device) {
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const row = await claim(
    { deviceId: device.id, generation: device.generation, userId: device.ownerId },
    device,
  );
  if (!row) return { commands: [], ...homeMeta() };
  try {
    const command = homeCommandSchema.parse({
      ...decryptHomeAction(row),
      id: row.id,
      claimToken: row.claimToken,
      generation: device.generation,
      integrationId: row.integrationId,
      expiresAt: row.expiresAt.toISOString(),
      serverTime: new Date().toISOString(),
    });
    await assertHomeRequestAllowed(command, device.ownerId, device.id);
    return { commands: [command], ...homeMeta() };
  } catch (error) {
    await finishHomeAction(row.id, row.claimToken!, null, safeCode(error));
    throw error;
  }
}

async function emitHome(userId: string, integrationId: string, entities: unknown[]) {
  const payload = { integrationId, entities, ...homeMeta() };
  await publishStream('home.updated', payload, undefined, 'real', userId).catch((error) =>
    logger.error({ err: error }, 'Home stream delivery failed'),
  );
  const devices = await db.device.findMany({
    where: { ownerId: userId },
    select: { id: true, generation: true },
  });
  await Promise.allSettled(
    devices.map((device) =>
      publishDeviceStream('device.home.updated', payload, device.id, device.generation),
    ),
  );
}
export async function finishHomeAction(
  id: string,
  token: string,
  result: unknown,
  errorCode?: string,
) {
  const emitted = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const row = await tx.homeAction.findUnique({ where: { id } });
      if (!row || row.claimToken !== token)
        throw new AppError(
          409,
          'HOME_CLAIM_EXPIRED',
          'The command belongs to another execution attempt.',
        );
      if (!pending.includes(row.status)) return null;
      if (
        row.deviceId &&
        !(
          await tx.device.updateMany({
            where: { id: row.deviceId, ownerId: row.userId, generation: row.generation ?? -1 },
            data: { generation: row.generation ?? -1 },
          })
        ).count
      )
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      if (row.status !== 'running' || !row.leaseUntil || +row.leaseUntil < Date.now())
        throw new AppError(409, 'HOME_CLAIM_EXPIRED', 'The execution lease has expired.');
      const consumed = await tx.homeAction.updateMany({
        where: { id, claimToken: token, status: 'running', leaseUntil: { gt: new Date() } },
        data: { status: 'completing' },
      });
      if (!consumed.count) {
        const current = await tx.homeAction.findUnique({ where: { id } });
        if (
          current?.claimToken === token &&
          ['succeeded', 'failed', 'expired', 'queued'].includes(current.status)
        )
          return null;
        throw new AppError(409, 'HOME_CLAIM_EXPIRED', 'The execution lease has expired.');
      }
      const integration = row.integrationId
        ? await tx.homeIntegration.findUnique({ where: { id: row.integrationId } })
        : null;
      const now = new Date();
      if (errorCode) {
        const retry =
          row.attempts < 3 &&
          +row.expiresAt > +now + 30000 &&
          ![
            'HOME_AUTH_REJECTED',
            'HOME_FAILSAFE_REQUIRED',
            'HOME_ACTION_EXPIRED',
            'HOME_ENTITY_INVALID',
            'HOME_TEMPERATURE_RANGE',
          ].includes(errorCode);
        await tx.homeAction.update({
          where: { id },
          data: {
            status: retry ? 'queued' : 'failed',
            error: errorCode,
            nextAttemptAt: new Date(+now + (row.attempts === 1 ? 5000 : 30000)),
            leaseUntil: null,
            finishedAt: retry ? null : now,
            ...(!retry ? { request: '' } : {}),
          },
        });
        if (
          integration &&
          [
            'HOME_AUTH_REJECTED',
            'HOME_PROVIDER_UNAVAILABLE',
            'HOME_RESPONSE_INVALID',
            'HOME_PROVIDER_TIMEOUT',
          ].includes(errorCode)
        )
          await tx.homeIntegration.update({
            where: { id: integration.id },
            data: { connected: false, lastError: errorCode },
          });
        return row.deviceId
          ? {
              failure: {
                provider: integration?.kind ?? 'home-discovery',
                operation: row.kind,
                code: errorCode,
              },
            }
          : null;
      }
      const parsed = homeResultSchema.parse(result),
        request = decryptHomeAction(row);
      if (
        (row.kind === 'discover') !== (parsed.kind === 'discovery') ||
        (row.kind === 'refresh' && parsed.kind !== 'refresh') ||
        (['switch', 'temperature'].includes(row.kind) && parsed.kind !== 'service')
      )
        throw new AppError(400, 'HOME_RESULT_INVALID', 'Observation does not match the command.');
      const entities =
        parsed.kind === 'refresh'
          ? parsed.entities
          : parsed.kind === 'service'
            ? [parsed.entity]
            : [];
      if (entities.some((entity) => entity.integrationId !== row.integrationId))
        throw new AppError(
          400,
          'HOME_RESULT_INVALID',
          'Observation belongs to another integration.',
        );
      if (
        parsed.kind === 'service' &&
        (parsed.entity.id !== request.entityId ||
          !parsed.entity.available ||
          (request.operation === 'temperature'
            ? parsed.entity.targetC === null ||
              Math.abs(parsed.entity.targetC - request.temperatureC!) > 0.1
            : parsed.entity.state !== (request.on ? 'on' : 'off')))
      )
        throw new AppError(
          409,
          'HOME_STATE_UNCONFIRMED',
          'Observed state does not confirm the requested action.',
        );
      if (integration) {
        await sampleHomeEnergy(tx, integration, entities, now);
        if (parsed.kind === 'refresh')
          await tx.homeEntity.deleteMany({
            where: {
              integrationId: integration.id,
              entityId: { notIn: entities.map((entity) => entity.id) },
            },
          });
        for (const entity of entities) {
          const key = { integrationId: integration.id, entityId: entity.id },
            old = await tx.homeEntity.findUnique({ where: { integrationId_entityId: key } }),
            onSinceAt = entity.state === 'on' ? (old?.onSinceAt ?? now) : null;
          await tx.homeEntity.upsert({
            where: { integrationId_entityId: key },
            create: { ...key, data: entity, observedAt: now, onSinceAt },
            update: { data: entity, observedAt: now, onSinceAt },
          });
        }
        await tx.homeIntegration.update({
          where: { id: integration.id },
          data: {
            connected: true,
            lastSuccessAt: now,
            lastError: null,
            ...(parsed.kind === 'refresh'
              ? { automationReady: parsed.automationReady, truncated: parsed.truncated }
              : {}),
          },
        });
      }
      await tx.homeAction.update({
        where: { id },
        data: {
          status: 'succeeded',
          result: parsed,
          request: '',
          error: null,
          finishedAt: now,
          leaseUntil: null,
        },
      });
      return integration ? { userId: row.userId, integrationId: integration.id, entities } : null;
    }),
  );
  if (emitted?.failure)
    await recordOperationFailure(
      emitted.failure.provider,
      emitted.failure.operation,
      emitted.failure.code,
    );
  else if (emitted) await emitHome(emitted.userId, emitted.integrationId, emitted.entities);
}

export async function acceptHomeResult(
  device: Device,
  id: string,
  input: z.input<typeof homeCommandResultSchema>,
) {
  const body = homeCommandResultSchema.parse(input),
    row = await db.homeAction.findFirst({
      where: {
        id,
        deviceId: device.id,
        generation: device.generation,
        userId: device.ownerId ?? '',
      },
    });
  if (!row) throw new AppError(404, 'HOME_ACTION_NOT_FOUND', 'Command not found.');
  if (
    (!pending.includes(row.status) || (row.status === 'queued' && row.error)) &&
    row.claimToken === body.claimToken
  )
    return;
  if (!body.success)
    return finishHomeAction(
      id,
      body.claimToken,
      null,
      body.errorCode ?? 'HOME_PROVIDER_UNAVAILABLE',
    );
  const observation = body.observation!,
    integration = row.integrationId
      ? await db.homeIntegration.findUnique({ where: { id: row.integrationId } })
      : null,
    at = new Date().toISOString();
  const request = decryptHomeAction(row);
  let result: unknown;
  if (request.kind === 'discover' && observation.kind === 'discovery') result = observation;
  else if (
    integration &&
    observation.kind !== 'discovery' &&
    ((integration.kind === 'homeassistant' && observation.kind === 'ha') ||
      (integration.kind === 'shelly' && observation.kind === 'shelly'))
  ) {
    const mapped =
      observation.kind === 'ha'
        ? haEntities(
            integration.id,
            observation.states,
            at,
            request.preferred,
            observation.temperatureUnit,
          )
        : {
            entities: shellyEntities(integration.id, integration.name, observation.status, at),
            truncated: false,
          };
    result =
      row.kind === 'refresh'
        ? {
            kind: 'refresh',
            ...mapped,
            truncated: mapped.truncated || (observation.kind === 'ha' && observation.truncated),
            automationReady: observation.kind === 'ha' ? observation.automationReady : true,
          }
        : { kind: 'service', entity: mapped.entities.find((entity) => entity.id === row.entityId) };
  } else throw new AppError(400, 'HOME_RESULT_INVALID', 'Unexpected device observation.');
  await finishHomeAction(id, body.claimToken, result);
}

export async function runHomeActions() {
  const started = Date.now();
  for (let i = 0; i < 20 && Date.now() - started < 40000; i++) {
    const row = await claim({
      ...{ deviceId: null },
      ...(homeOrigin().origin ? { integration: { is: homeOrigin() } } : {}),
    });
    if (!row) break;
    try {
      const command = decryptHomeAction(row);
      await assertHomeRequestAllowed(command, row.userId, row.deviceId);
      await finishHomeAction(
        row.id,
        row.claimToken!,
        await executePublicHome(command, row.integrationId!, row.id, row.expiresAt),
      );
    } catch (error) {
      await finishHomeAction(row.id, row.claimToken!, null, safeCode(error)).catch((e) =>
        logger.error({ err: e, actionId: row.id }, 'Home command completion failed'),
      );
    }
  }
  await databaseWrite(() =>
    db.homeAction.updateMany({
      where: {
        status: { in: pending },
        OR: [
          { expiresAt: { lte: new Date() } },
          { attempts: { gte: 3 }, leaseUntil: { lte: new Date() } },
        ],
      },
      data: {
        status: 'expired',
        request: '',
        error: 'HOME_ACTION_EXPIRED',
        finishedAt: new Date(),
        leaseUntil: null,
      },
    }),
  );
}
export async function refreshHomeConnections() {
  const rows = await db.homeIntegration.findMany({
    where: {
      ...homeOrigin(),
      OR: [{ lastSuccessAt: null }, { lastSuccessAt: { lte: new Date(Date.now() - 30000) } }],
    },
    take: 500,
    orderBy: { lastSuccessAt: 'asc' },
  });
  for (const row of rows) {
    if (
      row.transport === 'agent' &&
      !(await db.device.findFirst({
        where: {
          id: row.deviceId ?? '',
          ownerId: row.userId,
          lastSeenAt: { gt: new Date(Date.now() - 120000) },
        },
      }))
    )
      continue;
    if (
      await db.homeAction.findFirst({
        where: { integrationId: row.id, status: { in: pending }, expiresAt: { gt: new Date() } },
      })
    )
      continue;
    try {
      await queueHomeAction(
        row.userId,
        row,
        integrationRequest(row),
        'refresh:' + row.id + ':' + Math.floor(Date.now() / 30000),
      );
    } catch (error) {
      logger.error({ err: error, integrationId: row.id }, 'Home refresh could not be queued');
    }
  }
}
export async function removeHomeIntegration(userId: string, id: string) {
  const row = await db.homeIntegration.findFirst({ where: { id, userId, ...homeOrigin() } });
  if (!row) return;
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.homeAction.updateMany({
        where: { integrationId: id, status: { in: pending } },
        data: {
          status: 'expired',
          request: '',
          error: 'HOME_DISCONNECTED',
          finishedAt: new Date(),
        },
      });
      await tx.homeIntegration.delete({ where: { id } });
    }),
  );
}
