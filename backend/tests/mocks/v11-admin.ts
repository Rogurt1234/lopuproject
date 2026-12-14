import type { Prisma } from '@prisma/client';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v11-admin.json' with { type: 'json' };

export async function loadAdminFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Administrator fixtures require explicit non-production mock mode.');
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } }),
    device = await db.device.findUniqueOrThrow({ where: { id: raw.device.id } }),
    now = new Date(),
    expiresAt = new Date(+now + 15 * 60000);
  await db.device.update({
    where: { id: device.id },
    data: { health: raw.device.health, lastSeenAt: now },
  });
  await db.featureFlag.upsert({
    where: { id: raw.flag.id },
    create: {
      id: raw.flag.id,
      key: raw.flag.key,
      environment: raw.flag.environment,
      scopeType: 'global',
      scopeId: '',
      enabled: true,
      rolloutPercent: 100,
      createdById: owner.id,
    },
    update: {},
  });
  await db.adminBroadcast.upsert({
    where: { id: raw.broadcast.id },
    create: {
      id: raw.broadcast.id,
      authorId: owner.id,
      text: raw.broadcast.text,
      targetKind: 'selected',
      recipientCount: 1,
      expiresAt,
    },
    update: { expiresAt },
  });
  await db.adminBroadcastRecipient.upsert({
    where: {
      broadcastId_deviceId_generation: {
        broadcastId: raw.broadcast.id,
        deviceId: device.id,
        generation: device.generation,
      },
    },
    create: {
      broadcastId: raw.broadcast.id,
      deviceId: device.id,
      generation: device.generation,
      announcedAt: now,
    },
    update: {},
  });
  const story = await db.story.findFirst({ orderBy: { id: 'asc' } });
  if (story)
    await db.storyCuration.upsert({
      where: { storyId: story.id },
      create: { storyId: story.id, actorId: owner.id, mode: 'pin', priority: 80, expiresAt },
      update: {},
    });
  const { id, reporterKind, itemType, itemId, issue, comment, context, status } = raw.feedback;
  await db.feedbackReport.upsert({
    where: { id },
    create: {
      id,
      reporterKind,
      reporterUserId: owner.id,
      itemType,
      itemId,
      issue,
      comment,
      context: context as Prisma.InputJsonValue,
      status,
    },
    update: {},
  });
  await db.deviceLogConsent.upsert({
    where: { id: raw.consent.id },
    create: {
      id: raw.consent.id,
      deviceId: device.id,
      generation: device.generation,
      ownerId: owner.id,
      expiresAt,
      usedAt: now,
    },
    update: {},
  });
  await db.deviceLogRequest.upsert({
    where: { id: raw.request.id },
    create: {
      id: raw.request.id,
      deviceId: device.id,
      generation: device.generation,
      consentId: raw.consent.id,
      requestedById: owner.id,
      status: 'completed',
      records: [{ ...raw.record, at: now.toISOString() }],
      expiresAt: new Date(+now + 5 * 60000),
      completedAt: now,
    },
    update: {},
  });
  await db.adminJobRequest.upsert({
    where: { id: raw.job.id },
    create: {
      id: raw.job.id,
      name: 'currency',
      requestedById: owner.id,
      status: 'success',
      startedAt: now,
      finishedAt: now,
    },
    update: {},
  });
  await db.adminAudit.upsert({
    where: { id: raw.audit.id },
    create: {
      id: raw.audit.id,
      actorId: owner.id,
      method: 'GET',
      action: raw.audit.action,
      targetType: 'users',
      requestId: raw.audit.requestId,
      status: 200,
      finishedAt: now,
    },
    update: {},
  });
}
