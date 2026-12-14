import { createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { homeControlSchema } from '../api/home-types.js';
import { acquireJobLease, releaseJobLease } from './job-leases.js';
import {
  ownedIntegration,
  integrationEntities,
  integrationRequest,
  queueHomeAction,
  homeActionDto,
  homeMeta,
} from './home-connections.js';
export async function controlHome(
  userId: string,
  integrationId: string,
  input: z.input<typeof homeControlSchema>,
  runtime?: { seconds: number; expiresAt: Date },
) {
  const body = homeControlSchema.parse(input),
    row = await ownedIntegration(userId, integrationId),
    lease = await acquireJobLease('home-control:' + userId, 15000);
  if (!lease)
    throw new AppError(
      409,
      'HOME_CONTROL_BUSY',
      'Another command for this entity is being prepared.',
    );
  try {
    const prior = await db.homeAction.findUnique({
      where: { requestKey: userId + ':control:' + body.requestId },
    });
    const inputHash = createHash('sha256')
      .update(JSON.stringify({ integrationId, ...body }))
      .digest('hex');
    if (prior) {
      if (prior.requestHash !== inputHash)
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This request id was used for different input.',
        );
      return { action: homeActionDto(prior), ...homeMeta() };
    }
    const snapshot = await integrationEntities(row),
      entity = snapshot.items.find((v) => v.id === body.entityId);
    if (!entity?.available || entity.stale)
      throw new AppError(
        409,
        'HOME_STATE_UNAVAILABLE',
        'Refresh the entity before controlling it.',
      );
    if (
      (row.kind === 'shelly' && body.action === 'temperature') ||
      !['light', 'switch', 'climate'].includes(entity.domain)
    )
      throw new AppError(400, 'HOME_CONTROL_UNSUPPORTED', 'Unsupported control operation.');
    if (
      await db.homeAction.findFirst({
        where: {
          integrationId: row.id,
          entityId: entity.id,
          status: { in: ['queued', 'running'] },
          expiresAt: { gt: new Date() },
        },
      })
    )
      throw new AppError(409, 'HOME_ACTION_PENDING', 'Wait for the pending action to finish.');
    if (runtime && !row.automationReady)
      throw new AppError(
        409,
        'HOME_FAILSAFE_REQUIRED',
        'This entity needs a local automation failsafe.',
      );
    const on =
      body.action === 'toggle'
        ? entity.state === 'on'
          ? false
          : entity.state === 'off'
            ? true
            : null
        : body.action === 'on'
          ? true
          : body.action === 'off'
            ? false
            : null;
    if (body.action === 'toggle' && on === null)
      throw new AppError(409, 'HOME_STATE_UNAVAILABLE', 'A toggle requires a known on/off state.');
    if (entity.domain === 'climate' && body.action !== 'temperature')
      throw new AppError(
        400,
        'HOME_CONTROL_UNSUPPORTED',
        'Use the thermostat temperature control.',
      );
    const rule =
      on === true
        ? await db.automationRule.findUnique({
            where: { integrationId_entityId: { integrationId: row.id, entityId: entity.id } },
          })
        : null;
    if (rule?.enabled && !runtime) {
      const { automationParamsSchema } = await import('../api/home-types.js');
      const seconds = automationParamsSchema.parse(rule.params).maxRuntimeMinutes * 60;
      runtime = { seconds, expiresAt: new Date(Date.now() + seconds * 1000) };
      if (!row.automationReady)
        throw new AppError(
          409,
          'HOME_FAILSAFE_REQUIRED',
          'This entity needs a local automation failsafe.',
        );
    }
    const request = integrationRequest(
      row,
      body.action === 'temperature' ? 'temperature' : 'switch',
      {
        entityId: entity.id,
        on,
        temperatureC: body.temperatureC ?? null,
        maxRuntimeSeconds: runtime?.seconds ?? null,
        preferred: [entity.id],
      },
    );
    const action = await queueHomeAction(
      userId,
      row,
      request,
      'control:' + body.requestId,
      runtime?.expiresAt,
      undefined,
      inputHash,
    );
    return { action: homeActionDto(action), ...homeMeta() };
  } finally {
    await releaseJobLease(lease);
  }
}
