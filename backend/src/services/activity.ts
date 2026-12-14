import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { uiTextSchema } from '../lib/ui-locale.js';
import {
  activityItemSchema,
  activityPageSchema,
  type ActivityItem,
  type ActivityQuery,
} from '../api/activity-types.js';
import copy from '../api/activity-copy.json' with { type: 'json' };
import { serializeNotification } from './notifications.js';
import {
  activityAccessHash,
  activityPageContext,
  invalidActivityCursor,
} from './activity-cursor.js';

const titles = z.record(z.string(), uiTextSchema).parse(copy.titles);
const coverage = activityPageSchema.shape.coverage.parse(copy.coverage);
const origin = () => ({ origin: 'real' });
async function activityAccess(userId: string) {
  const [memberships, devices] = await Promise.all([
    db.householdMember.findMany({
      where: { userId, household: origin() },
      select: { householdId: true, joinedAt: true },
      orderBy: { householdId: 'asc' },
    }),
    db.device.findMany({
      where: { ownerId: userId },
      select: { id: true, generation: true },
      orderBy: { id: 'asc' },
    }),
  ]);
  return { memberships, devices, hash: activityAccessHash(JSON.stringify([memberships, devices])) };
}
const outcome = (status: string | null): ActivityItem['outcome'] => {
  if (status === 'succeeded') return 'succeeded';
  if (status === 'cancelled' || status === 'canceled') return 'cancelled';
  if (status === 'failed' || status === 'expired') return 'failed';
  return status === 'queued' || status === 'running' || status === null ? 'pending' : null;
};
const summary = (value: string | null) =>
  value
    ?.replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim()
    .slice(0, 500) || null;
function item(
  type: ActivityItem['type'],
  id: string,
  suffix: string,
  at: Date,
  resource: ActivityItem['target']['resource'],
  targetId: string,
  status: ActivityItem['outcome'],
  detail: string | null = null,
): ActivityItem {
  const event = `${type}.${suffix}`;
  return {
    id: type + ':' + id,
    type,
    event: activityItemSchema.shape.event.parse(event),
    occurredAt: at.toISOString(),
    title: titles[event]!,
    summary: summary(detail),
    outcome: status,
    target: { resource, id: targetId },
  };
}
export async function accountActivity(req: Request, res: Response, query: ActivityQuery) {
  const userId = req.user!.id,
    access = await activityAccess(userId);
  const page = activityPageContext(req, res, query, access.hash),
    take = page.limit + 1;
  const householdIds = access.memberships.map((row) => row.householdId);
  const deviceScopes = access.devices.map((row) => ({
    deviceId: row.id,
    generation: row.generation,
  }));
  const selected = (type: ActivityItem['type']) => !query.type || query.type === type;
  const batches = await Promise.all([
    selected('automation')
      ? db.automationAction
          .findMany({
            where: {
              rule: { userId, integration: origin() },
              finishedAt: { ...page.range, not: null },
              ...page.boundary('automation', 'finishedAt'),
            },
            orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
            take,
            select: {
              id: true,
              finishedAt: true,
              status: true,
              rule: { select: { id: true, name: true } },
            },
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'automation',
                row.id,
                'finished',
                row.finishedAt!,
                'automations',
                row.rule.id,
                outcome(row.status),
                row.rule.name,
              ),
            ),
          )
      : [],
    selected('notification')
      ? db.notification
          .findMany({
            where: {
              userId,
              createdAt: page.range,
              AND: [
                {
                  OR: [
                    { householdNoticeId: null },
                    { householdNotice: { householdId: { in: householdIds } } },
                  ],
                },
                page.boundary('notification', 'createdAt'),
              ],
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take,
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'notification',
                row.id,
                'created',
                row.createdAt,
                'notifications',
                row.id,
                null,
                serializeNotification(row).title,
              ),
            ),
          )
      : [],
    selected('parcel')
      ? db.parcelBookmark
          .findMany({
            where: {
              ...origin(),
              userId,
              createdAt: page.range,
              AND: [
                page.boundary('parcel', 'createdAt'),
                { OR: [{ householdId: null }, { householdId: { in: householdIds } }] },
              ],
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take,
            select: { id: true, createdAt: true, label: true },
          })
          .then((rows) =>
            rows.map((row) =>
              item('parcel', row.id, 'saved', row.createdAt, 'parcels', row.id, null, row.label),
            ),
          )
      : [],
    selected('invitation')
      ? db.householdInvite
          .findMany({
            where: {
              inviterId: userId,
              householdId: { in: householdIds },
              acceptedAt: { ...page.range, not: null },
              ...page.boundary('invitation', 'acceptedAt'),
            },
            orderBy: [{ acceptedAt: 'desc' }, { id: 'desc' }],
            take,
            select: { id: true, acceptedAt: true, household: { select: { id: true, name: true } } },
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'invitation',
                row.id,
                'accepted',
                row.acceptedAt!,
                'households',
                row.household.id,
                'succeeded',
                row.household.name,
              ),
            ),
          )
      : [],
    selected('device') && deviceScopes.length
      ? db.deviceAction
          .findMany({
            where: {
              createdAt: page.range,
              AND: [{ OR: deviceScopes }, page.boundary('device', 'createdAt')],
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take,
            select: { id: true, createdAt: true, deviceId: true, status: true },
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'device',
                row.id,
                'action',
                row.createdAt,
                'devices',
                row.deviceId,
                outcome(row.status),
              ),
            ),
          )
      : [],
    selected('home')
      ? db.homeAction
          .findMany({
            where: {
              userId,
              finishedAt: { ...page.range, not: null },
              requestKey: { not: { startsWith: userId + ':automation:' } },
              integrationId: { not: null },
              integration: origin(),
              AND: [
                page.boundary('home', 'finishedAt'),
                { OR: [{ deviceId: null }, ...deviceScopes] },
              ],
            },
            orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
            take,
            select: { id: true, finishedAt: true, status: true, integrationId: true },
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'home',
                row.id,
                'finished',
                row.finishedAt!,
                'integrations',
                row.integrationId!,
                outcome(row.status),
              ),
            ),
          )
      : [],
    selected('calendar')
      ? db.calendarMutation
          .findMany({
            where: {
              connection: { userId, ...origin() },
              result: { not: Prisma.DbNull },
              NOT: { result: { equals: Prisma.JsonNull } },
              createdAt: page.range,
              ...page.calendarBoundary(),
            },
            orderBy: [{ createdAt: 'desc' }, { connectionId: 'desc' }, { requestId: 'desc' }],
            take,
            select: { connectionId: true, requestId: true, createdAt: true },
          })
          .then((rows) =>
            rows.map((row) =>
              item(
                'calendar',
                row.connectionId + ':' + row.requestId,
                'created',
                row.createdAt,
                'calendars',
                row.connectionId,
                'succeeded',
              ),
            ),
          )
      : [],
  ]);
  if ((await activityAccess(userId)).hash !== access.hash) invalidActivityCursor();
  const now = new Date().toISOString();
  return activityPageSchema.parse({
    ...page.finish(batches.flat()),
    snapshotAt: page.snapshotAt,
    coverage,
    updatedAt: now,
    stale: false,
    source: { id: 'hommik:activity', type: 'derived', observedAt: now },
  });
}
