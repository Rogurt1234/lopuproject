import { createHash, randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import type { AutomationRule } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import {
  automationInputSchema,
  automationPatchSchema,
  automationRuleSchema,
  automationParamsSchema,
  overrideSchema,
} from '../api/home-types.js';
import {
  ownedIntegration,
  integrationEntities,
  homeOrigin,
  homeMeta,
  integrationRequest,
  queueHomeAction,
} from './home-connections.js';
import { getPreferences } from './preferences.js';
import { priceFinal, energySettings } from './energy.js';
import { getElectricity } from './electricity.js';
import { planAutomation, automationWindow, automationSlots } from './automation-planner.js';
import { storedAutomationPlan } from './home-energy.js';
import { publishStream } from './stream.js';
import { acquireJobLease, releaseJobLease } from './job-leases.js';
import { buildDeadlinePlan } from './forecast/deadline-plan.js';
import { getElectricityForecast } from './forecast/read.js';

export const automationDto = (row: AutomationRule) =>
  automationRuleSchema.parse({
    id: row.id,
    integrationId: row.integrationId,
    entityId: row.entityId,
    name: row.name,
    kind: row.kind,
    enabled: row.enabled,
    params: row.params,
    override: { mode: row.overrideMode, until: row.overrideUntil?.toISOString() ?? null },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
export async function ownedAutomation(userId: string, id: string) {
  const row = await db.automationRule.findFirst({
    where: { id, userId, integration: homeOrigin() },
  });
  if (!row) throw new AppError(404, 'AUTOMATION_NOT_FOUND', 'Rule not found.');
  return row;
}
export async function automationChanged(row: AutomationRule, reason: string) {
  await publishStream(
    'automation.updated',
    { ruleId: row.id, reason, ...homeMeta() },
    undefined,
    'real',
    row.userId,
  );
}
export async function saveAutomation(
  userId: string,
  input: z.input<typeof automationInputSchema> | z.input<typeof automationPatchSchema>,
  id?: string,
) {
  const lease = await acquireJobLease('automation-edit:' + userId, 15000);
  if (!lease) throw new AppError(409, 'AUTOMATION_BUSY', 'Another rule change is in progress.');
  try {
    const old = id ? await ownedAutomation(userId, id) : null,
      patch = old ? automationPatchSchema.parse(input) : null;
    const body = automationInputSchema.parse(
      old
        ? {
            integrationId: old.integrationId,
            entityId: old.entityId,
            name: old.name,
            kind: old.kind,
            enabled: old.enabled,
            ...patch,
            params: { ...automationParamsSchema.parse(old.params), ...patch?.params },
          }
        : input,
    );
    const integration = await ownedIntegration(userId, body.integrationId),
      snapshot = await integrationEntities(integration),
      entity = snapshot.items.find((e) => e.id === body.entityId);
    if (
      !integration.automationReady ||
      !entity?.available ||
      entity.stale ||
      entity.domain !== 'switch'
    )
      throw new AppError(
        409,
        'HOME_FAILSAFE_REQUIRED',
        'A fresh switch with a local runtime failsafe is required.',
      );
    for (const entityId of [body.params.energyEntityId, body.params.powerEntityId])
      if (entityId && !snapshot.items.some((e) => e.id === entityId && e.available))
        throw new AppError(
          400,
          'AUTOMATION_SENSOR_INVALID',
          'Select an available sensor from this integration.',
        );
    if (!old && (await db.automationRule.count({ where: { userId } })) >= 5)
      throw new AppError(409, 'AUTOMATION_LIMIT', 'An account can control at most five loads.');
    const existing = await db.automationRule.findUnique({
      where: {
        integrationId_entityId: { integrationId: body.integrationId, entityId: body.entityId },
      },
    });
    if (existing && existing.id !== old?.id)
      throw new AppError(409, 'AUTOMATION_ENTITY_IN_USE', 'This load already has a rule.');
    if (old && (old.integrationId !== body.integrationId || old.entityId !== body.entityId))
      throw new AppError(
        409,
        'AUTOMATION_TARGET_IMMUTABLE',
        'Delete the old rule before choosing another load.',
      );
    const oldParams = old ? automationParamsSchema.parse(old.params) : null,
      resetTask =
        !old ||
        old.kind !== body.kind ||
        (['planning', 'deadline', 'hours', 'targetKwh', 'powerKw'] as const).some(
          (key) => oldParams?.[key] !== body.params[key],
        );
    if (
      body.params.planning === 'deadline' &&
      resetTask &&
      (Date.parse(body.params.deadline!) <= Date.now() ||
        Date.parse(body.params.deadline!) > Date.now() + 7 * 86400000)
    )
      throw new AppError(
        400,
        'AUTOMATION_DEADLINE_RANGE',
        'Choose a future deadline within seven days.',
      );
    const data = {
      ...body,
      params: body.params,
      ...(resetTask
        ? {
            taskStartedAt: body.params.planning === 'deadline' ? new Date() : null,
            taskCompletedMinutes: 0,
          }
        : {}),
    };
    const row = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const saved = old
          ? await tx.automationRule.update({ where: { id: old.id }, data })
          : await tx.automationRule.create({ data: { ...data, userId } });
        if (old) {
          await tx.automationAction.updateMany({
            where: { ruleId: old.id, status: 'queued' },
            data: { status: 'cancelled', finishedAt: new Date() },
          });
          await tx.automationPlan.deleteMany({ where: { ruleId: old.id } });
        }
        return saved;
      }),
    );
    await automationChanged(row, old ? 'updated' : 'created');
    return { rule: automationDto(row), ...homeMeta() };
  } finally {
    await releaseJobLease(lease);
  }
}
export async function setAutomationOverride(
  userId: string,
  id: string,
  input: z.input<typeof overrideSchema>,
) {
  const body = overrideSchema.parse(input),
    row = await ownedAutomation(userId, id),
    params = automationParamsSchema.parse(row.params),
    until = body.until ? new Date(body.until) : null;
  if (
    body.mode !== 'auto' &&
    (!until || +until <= Date.now() || +until > Date.now() + 24 * 3600000)
  )
    throw new AppError(
      400,
      'AUTOMATION_OVERRIDE_EXPIRY',
      'ON/OFF needs an expiry within the next 24 hours.',
    );
  if (body.mode === 'on' && +until! > Date.now() + params.maxRuntimeMinutes * 60000)
    throw new AppError(
      400,
      'AUTOMATION_RUNTIME_LIMIT',
      'ON cannot exceed the maximum continuous runtime.',
    );
  const updated = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.homeAction.updateMany({
        where: {
          integrationId: row.integrationId,
          entityId: row.entityId,
          status: { in: ['queued', 'running'] },
        },
        data: {
          status: 'expired',
          request: '',
          error: 'HOME_MANUAL_OVERRIDE',
          finishedAt: new Date(),
        },
      });
      await tx.automationAction.updateMany({
        where: { ruleId: id, status: 'queued', on: true },
        data: { status: 'cancelled', finishedAt: new Date() },
      });
      return tx.automationRule.update({
        where: { id },
        data: { overrideMode: body.mode, overrideUntil: body.mode === 'auto' ? null : until },
      });
    }),
  );
  await automationChanged(updated, 'override');
  return { rule: automationDto(updated), ...homeMeta() };
}

export async function buildAutomationPlan(row: AutomationRule, date?: string) {
  if (automationParamsSchema.parse(row.params).planning === 'deadline')
    return buildDeadlinePlan(row, date);
  const preferences = await getPreferences(row.userId),
    zone = preferences.location.timezone,
    local = DateTime.now().setZone(zone),
    day = date ?? local.toISODate()!,
    params = automationParamsSchema.parse(row.params);
  const { start, end } = automationWindow(params, day, zone);
  let stale = false;
  for (const name of ['today', 'tomorrow'] as const) {
    const estoniaDay = DateTime.now()
      .setZone('Europe/Tallinn')
      .plus({ days: name === 'tomorrow' ? 1 : 0 })
      .startOf('day');
    if (+start < +estoniaDay.plus({ days: 1 }) && +end > +estoniaDay)
      try {
        stale = (await getElectricity(name, row.userId)).stale || stale;
      } catch {
        stale = true;
      }
  }
  const raw = await db.electricityPrice.findMany({
    where: { area: 'ee', from: { lt: end.toJSDate() }, to: { gt: start.toJSDate() } },
    orderBy: { from: 'asc' },
  });
  let prices: {
      from: string;
      to: string;
      finalCentsKwh: number;
      source: 'official' | 'forecast';
    }[] = [],
    modelVersion: string | null = null;
  try {
    prices = (
      await priceFinal(
        raw.map((r) => ({
          from: r.from.toISOString(),
          to: r.to.toISOString(),
          price: r.priceEurMwh,
        })),
        await energySettings(row.userId),
        start.toJSDate(),
      )
    ).prices.map((p) => ({
      from: p.from,
      to: p.to,
      finalCentsKwh: p.finalCentsKwh,
      source: 'official',
    }));
  } catch {
    stale = true;
  }
  if (params.allowForecast) {
    const extended = await getElectricityForecast(7, row.userId, false),
      tomorrow = DateTime.now().setZone('Europe/Tallinn').startOf('day').plus({ days: 1 });
    prices = [
      ...prices.filter((slot) => Date.parse(slot.from) < +tomorrow),
      ...extended.slots.map((slot) => ({
        from: slot.from,
        to: slot.to,
        finalCentsKwh: slot.finalCentsKwhP50,
        source: slot.source,
      })),
    ];
    modelVersion = extended.modelVersion;
    stale = stale || extended.stale;
  }
  prices = automationSlots(prices, +start, +end);
  const old = await db.automationPlan.findUnique({
      where: { ruleId_date: { ruleId: row.id, date: day } },
    }),
    prior = storedAutomationPlan.safeParse(old?.payload),
    wasPlanned =
      prior.success &&
      prior.data.data.intervals.some(
        (interval) => Date.parse(interval.from) <= +local && Date.parse(interval.to) > +local,
      );
  const runtime = await db.automationRuntimeDay.findUnique({
      where: { ruleId_date: { ruleId: row.id, date: day } },
    }),
    relay = await db.homeEntity.findUnique({
      where: {
        integrationId_entityId: { integrationId: row.integrationId, entityId: row.entityId },
      },
    });
  const relayOn = relay?.onSinceAt && Date.now() - +relay.observedAt < 90000;
  const progress =
    +start <= +local && +end > +local
      ? {
          notBefore: new Date(
            (relayOn || wasPlanned ? Math.floor(+local / 900000) : Math.ceil(+local / 900000)) *
              900000,
          ).toISOString(),
          completedMinutes: runtime?.minutes ?? 0,
        }
      : {};
  const fingerprint = createHash('sha256')
      .update(JSON.stringify({ kind: row.kind, params, prices, stale, progress, version: 2 }))
      .digest('hex'),
    hasForecast = prices.some((slot) => slot.source === 'forecast');
  if (old?.fingerprint === fingerprint) return storedAutomationPlan.parse(old.payload);
  const planned = planAutomation(
    { id: row.id, kind: automationRuleSchema.shape.kind.parse(row.kind), params },
    day,
    zone,
    prices,
    stale,
    progress,
  );
  const data = {
    ...planned,
    basis:
      planned.status === 'unavailable'
        ? ('unavailable' as const)
        : hasForecast
          ? prices.every((slot) => slot.source === 'forecast')
            ? ('forecast' as const)
            : ('mixed' as const)
          : ('official' as const),
    tentative: hasForecast && planned.status !== 'unavailable',
    modelVersion,
  };
  const duration = prices.reduce((s, p) => s + Date.parse(p.to) - Date.parse(p.from), 0),
    baseline =
      duration && !hasForecast
        ? prices.reduce(
            (s, p) => s + p.finalCentsKwh * (Date.parse(p.to) - Date.parse(p.from)),
            0,
          ) / duration
        : null;
  const payload = storedAutomationPlan.parse({ data, prices, baseline });
  await databaseWrite(() =>
    db.automationPlan.upsert({
      where: { ruleId_date: { ruleId: row.id, date: day } },
      create: { ruleId: row.id, date: day, fingerprint, payload },
      update: { fingerprint, payload },
    }),
  );
  await automationChanged(row, 'schedule');
  return payload;
}

export async function automationSavings(userId: string, month?: string) {
  const preferences = await getPreferences(userId),
    currentMonth =
      month ?? DateTime.now().setZone(preferences.location.timezone).toFormat('yyyy-MM'),
    rules = await db.automationRule.findMany({
      where: { userId, integration: homeOrigin() },
      orderBy: { createdAt: 'asc' },
      include: {
        energy: { where: { date: { startsWith: currentMonth } } },
        plans: { where: { date: { startsWith: currentMonth } } },
      },
    });
  return {
    month: currentMonth,
    rules: rules.map((row) => {
      const sum = (
          key:
            | 'kwh'
            | 'shiftedKwh'
            | 'costEur'
            | 'uniformCostEur'
            | 'unpricedKwh'
            | 'unbaselinedKwh'
            | 'meterReadings'
            | 'powerReadings'
            | 'coverageMinutes',
        ) => row.energy.reduce((total, d) => total + d[key], 0),
        measured = sum('meterReadings') + sum('powerReadings') > 0,
        priced = measured && sum('unpricedKwh') < 1e-9,
        baselined = priced && sum('unbaselinedKwh') < 1e-9,
        projections = row.plans
          .map((p) => storedAutomationPlan.parse(p.payload).data.expectedSavingsEur)
          .filter((v): v is number => v !== null);
      return {
        ruleId: row.id,
        name: row.name,
        measuredKwh: measured ? sum('kwh') : null,
        shiftedKwh: priced ? sum('shiftedKwh') : null,
        actualCostEur: priced ? sum('costEur') : null,
        uniformCostEur: baselined ? sum('uniformCostEur') : null,
        savingsEur: baselined ? sum('uniformCostEur') - sum('costEur') : null,
        measurement:
          sum('meterReadings') > 0
            ? ('meter' as const)
            : sum('powerReadings') > 0
              ? ('power-integration' as const)
              : ('unavailable' as const),
        coverageMinutes: sum('coverageMinutes'),
        projectedSavingsEur: projections.length ? projections.reduce((s, v) => s + v, 0) : null,
      };
    }),
    ...homeMeta(),
  };
}

export async function queueAutomationSwitch(
  row: AutomationRule,
  on: boolean,
  expiresAt: Date,
  key: string,
  plannedAt = new Date(),
) {
  return databaseWrite(() =>
    db.automationAction.upsert({
      where: { key: row.id + ':' + key },
      create: { ruleId: row.id, key: row.id + ':' + key, on, plannedAt, expiresAt },
      update: {},
    }),
  );
}
export async function deleteAutomation(userId: string, id: string) {
  const row = await ownedAutomation(userId, id);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.homeAction.updateMany({
        where: {
          integrationId: row.integrationId,
          entityId: row.entityId,
          status: { in: ['queued', 'running'] },
        },
        data: {
          status: 'expired',
          request: '',
          error: 'HOME_RULE_DELETED',
          finishedAt: new Date(),
        },
      });
      await tx.automationRule.update({
        where: { id },
        data: {
          enabled: false,
          overrideMode: 'off',
          overrideUntil: new Date(Date.now() + 86400000),
        },
      });
      await tx.automationAction.updateMany({
        where: { ruleId: id, status: 'queued', on: true },
        data: { status: 'cancelled', finishedAt: new Date() },
      });
    }),
  );
  const integration = await ownedIntegration(userId, row.integrationId);
  await queueHomeAction(
    userId,
    integration,
    integrationRequest(integration, 'switch', { entityId: row.entityId, on: false }),
    'rule-delete:' + randomUUID(),
    new Date(Date.now() + 86400000),
  );
  await databaseWrite(() => db.automationRule.delete({ where: { id } }));
  await automationChanged(row, 'deleted');
}
