import { DateTime } from 'luxon';
import type { AutomationRule } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { logger } from '../logger.js';
import { AppError } from '../lib/errors.js';
import { automationParamsSchema, homeEntitySchema } from '../api/home-types.js';
import { buildAutomationPlan, queueAutomationSwitch, automationChanged } from './automations.js';
import {
  homeOrigin,
  ownedIntegration,
  integrationRequest,
  queueHomeAction,
} from './home-connections.js';
import { storedAutomationPlan } from './home-energy.js';
import { automationWindow } from './automation-planner.js';
import { getPreferences } from './preferences.js';
import { publishStream } from './stream.js';
import { serializeNotification } from './notifications.js';
import { deliverNotification } from './delivery.js';
import { officialExecutionPrice } from './forecast/execution.js';

async function failure(row: AutomationRule, id: string, code: string) {
  const existing = await db.notification.findUnique({ where: { id: 'automation:' + id } });
  if (existing) return;
  const language = (await getPreferences(row.userId)).language;
  const notice = await databaseWrite(() =>
    db.notification.create({
      data: {
        id: 'automation:' + id,
        userId: row.userId,
        type: 'automation',
        title:
          language === 'et'
            ? 'Hommik: automaatika vajab tähelepanu'
            : 'Hommik: automation needs attention',
        body:
          language === 'et'
            ? 'Koormust ei saanud ohutult juhtida. Kontrolli ühendust ja kohalikku tööaja kaitset.'
            : 'The load could not be controlled safely. Check its connection and local runtime failsafe.',
        deliveryDate: new Date().toISOString().slice(0, 10),
        severity: 70,
        data: { ruleId: row.id, errorCode: code },
      },
    }),
  );
  await publishStream(
    'alert.triggered',
    {
      ruleId: row.id,
      notification: serializeNotification(notice),
      updatedAt: notice.createdAt.toISOString(),
      stale: false,
    },
    undefined,
    'real',
    row.userId,
  );
  await deliverNotification(notice);
}
export async function planAutomations() {
  const rows = await db.automationRule.findMany({
    where: { enabled: true, integration: homeOrigin() },
    orderBy: { id: 'asc' },
  });
  for (const row of rows) {
    try {
      const zone = (await getPreferences(row.userId)).location.timezone;
      const params = automationParamsSchema.parse(row.params);
      if (params.planning === 'deadline') {
        await buildAutomationPlan(row);
        continue;
      }
      for (const date of [
        DateTime.now().setZone(zone).minus({ days: 1 }).toISODate()!,
        DateTime.now().setZone(zone).toISODate()!,
        ...Array.from(
          { length: params.allowForecast ? 7 : 1 },
          (_, offset) =>
            DateTime.now()
              .setZone(zone)
              .plus({ days: offset + 1 })
              .toISODate()!,
        ),
      ]) {
        const plan = await buildAutomationPlan(row, date);
        const bounds = automationWindow(automationParamsSchema.parse(row.params), date, zone);
        if (
          plan.data.status === 'unavailable' &&
          +bounds.start <= Date.now() &&
          +bounds.end > Date.now()
        )
          await failure(
            row,
            'plan:' + row.id + ':' + date,
            plan.data.reason ?? 'PRICES_UNAVAILABLE',
          );
      }
    } catch (error) {
      logger.error({ err: error, ruleId: row.id }, 'Automation planning failed');
    }
  }
}
async function reconcile(row: AutomationRule) {
  const now = new Date(),
    params = automationParamsSchema.parse(row.params),
    record = await db.homeEntity.findUnique({
      where: {
        integrationId_entityId: { integrationId: row.integrationId, entityId: row.entityId },
      },
    }),
    entity = homeEntitySchema.safeParse(record?.data),
    zone = (await getPreferences(row.userId)).location.timezone;
  if (!entity.success || !entity.data.available || !record) return;
  let override = row.overrideMode;
  if (row.overrideUntil && +row.overrideUntil <= +now) {
    await databaseWrite(() =>
      db.automationRule.update({
        where: { id: row.id },
        data: { overrideMode: 'auto', overrideUntil: null },
      }),
    );
    override = 'auto';
  }
  const date = DateTime.fromJSDate(now, { zone }).toISODate()!,
    yesterday = DateTime.fromJSDate(now, { zone }).minus({ days: 1 }).toISODate()!;
  const plans = (
    await db.automationPlan.findMany({ where: { ruleId: row.id, date: { in: [date, yesterday] } } })
  ).map((p) => storedAutomationPlan.parse(p.payload));
  const interval = plans
      .flatMap((p) =>
        p.data.status === 'planned' || p.data.status === 'partial' ? p.data.intervals : [],
      )
      .find((i) => Date.parse(i.from) <= +now && Date.parse(i.to) > +now),
    price = plans
      .flatMap((p) => p.prices)
      .find((p) => Date.parse(p.from) <= +now && Date.parse(p.to) > +now);
  const overRuntime =
    entity.data.state === 'on' &&
    record.onSinceAt &&
    +record.onSinceAt + params.maxRuntimeMinutes * 60000 <= +now;
  let desired: boolean | null =
    overRuntime || !row.enabled || override === 'off'
      ? false
      : override === 'on'
        ? true
        : interval
          ? true
          : row.kind === 'price_limit'
            ? price && price.finalCentsKwh > params.priceLimitCentsKwh!
              ? false
              : null
            : false;
  if (desired === null || entity.data.state === (desired ? 'on' : 'off')) return;
  if (desired && override !== 'on' && !(await officialExecutionPrice(row.userId, price, now)))
    return;
  if (desired && (Date.now() - +record.observedAt > 90000 || (!interval && override !== 'on')))
    return;
  const expiry = desired
    ? new Date(
        Math.min(
          +now + params.maxRuntimeMinutes * 60000,
          override === 'on' ? +row.overrideUntil! : Date.parse(interval!.to),
        ),
      )
    : new Date(+now + 86400000);
  if (+expiry <= +now) desired = false;
  const key = overRuntime
    ? 'runtime:' + record.onSinceAt?.toISOString()
    : override !== 'auto'
      ? 'override:' + row.updatedAt.toISOString()
      : interval
        ? 'interval:' + interval.from
        : 'outside:' + Math.floor(+now / 900000);
  await queueAutomationSwitch(row, desired, expiry, key + ':' + desired);
}
export async function executeAutomations() {
  const rows = await db.automationRule.findMany({
    where: { integration: homeOrigin() },
    orderBy: { id: 'asc' },
  });
  for (const row of rows)
    try {
      await reconcile(row);
    } catch (error) {
      logger.error({ err: error, ruleId: row.id }, 'Automation reconciliation failed');
    }
  const actions = await db.automationAction.findMany({
    where: {
      status: { in: ['queued', 'running'] },
      plannedAt: { lte: new Date() },
      rule: { integration: homeOrigin() },
    },
    orderBy: [{ on: 'asc' }, { plannedAt: 'asc' }],
    include: { rule: true },
    take: 100,
  });
  for (const action of actions) {
    try {
      if (action.homeActionId) {
        const home = await db.homeAction.findUnique({ where: { id: action.homeActionId } });
        if (home && ['queued', 'running'].includes(home.status)) continue;
        const status = home?.status === 'succeeded' ? 'succeeded' : 'failed';
        await databaseWrite(() =>
          db.automationAction.update({
            where: { id: action.id },
            data: {
              status,
              finishedAt: new Date(),
              error: home?.error ?? (home ? null : 'HOME_ACTION_MISSING'),
              attempts: home?.attempts ?? action.attempts,
            },
          }),
        );
        if (status === 'failed')
          await failure(action.rule, action.id, home?.error ?? 'HOME_ACTION_MISSING');
        await automationChanged(action.rule, 'action.' + status);
        continue;
      }
      const row = await db.automationRule.findUniqueOrThrow({ where: { id: action.ruleId } });
      if (
        action.on &&
        (!row.enabled ||
          (row.overrideMode === 'off' && row.overrideUntil && +row.overrideUntil > Date.now()))
      ) {
        await databaseWrite(() =>
          db.automationAction.update({
            where: { id: action.id },
            data: { status: 'cancelled', finishedAt: new Date() },
          }),
        );
        continue;
      }
      if (+action.expiresAt <= Date.now()) {
        await databaseWrite(() =>
          db.automationAction.update({
            where: { id: action.id },
            data: { status: 'expired', finishedAt: new Date(), error: 'HOME_ACTION_EXPIRED' },
          }),
        );
        await failure(row, action.id, 'HOME_ACTION_EXPIRED');
        continue;
      }
      if (
        await db.homeAction.findFirst({
          where: {
            integrationId: row.integrationId,
            entityId: row.entityId,
            status: { in: ['queued', 'running'] },
            expiresAt: { gt: new Date() },
          },
        })
      )
        continue;
      const integration = await ownedIntegration(row.userId, row.integrationId);
      if (action.on && !integration.automationReady)
        throw new AppError(409, 'HOME_FAILSAFE_REQUIRED', 'Local runtime failsafe is required.');
      const request = integrationRequest(integration, 'switch', {
        entityId: row.entityId,
        on: action.on,
        maxRuntimeSeconds: action.on ? Math.floor((+action.expiresAt - Date.now()) / 1000) : null,
        preferred: [row.entityId],
      });
      const home = await queueHomeAction(
        row.userId,
        integration,
        request,
        'automation:' + action.id,
        action.expiresAt,
      );
      await databaseWrite(() =>
        db.automationAction.update({
          where: { id: action.id },
          data: { status: 'running', homeActionId: home.id, attempts: 1 },
        }),
      );
    } catch (error) {
      const code = error instanceof AppError ? error.code : 'HOME_PROVIDER_UNAVAILABLE';
      await databaseWrite(() =>
        db.automationAction.update({
          where: { id: action.id },
          data: { status: 'failed', error: code, finishedAt: new Date() },
        }),
      );
      await failure(action.rule, action.id, code);
    }
  }
}
