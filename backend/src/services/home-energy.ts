import type { HomeIntegration, Prisma } from '@prisma/client';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { automationWindow } from './automation-planner.js';
import {
  homeEntitySchema,
  automationParamsSchema,
  automationScheduleSchema,
  type HomeEntity,
} from '../api/home-types.js';

export const storedAutomationPlan = z.object({
  data: automationScheduleSchema,
  prices: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      finalCentsKwh: z.number(),
      source: z.enum(['official', 'forecast']).default('official'),
    }),
  ),
  baseline: z.number().nullable(),
});

export async function sampleHomeEnergy(
  tx: Prisma.TransactionClient,
  integration: HomeIntegration,
  entities: HomeEntity[],
  now: Date,
) {
  const rules = await tx.automationRule.findMany({ where: { integrationId: integration.id } });
  for (const rule of rules) {
    const params = automationParamsSchema.parse(rule.params);
    const pref = await tx.preferences.findUnique({
        where: { userId: rule.userId },
        select: { document: true },
      }),
      location = z
        .object({ location: z.object({ timezone: z.string() }) })
        .safeParse(pref?.document),
      zone = location.success ? location.data.location.timezone : 'Europe/Tallinn';
    const relay = entities.find((e) => e.id === rule.entityId),
      oldRelay = relay
        ? await tx.homeEntity.findUnique({
            where: {
              integrationId_entityId: { integrationId: integration.id, entityId: rule.entityId },
            },
          })
        : null,
      oldRelayData = homeEntitySchema.safeParse(oldRelay?.data);
    if (
      relay?.available &&
      relay.state === 'on' &&
      oldRelay &&
      oldRelayData.success &&
      oldRelayData.data.available &&
      oldRelayData.data.state === 'on' &&
      +now - +oldRelay.observedAt <= 300000 &&
      +now > +oldRelay.observedAt
    ) {
      let left = +oldRelay.observedAt;
      while (left < +now) {
        const local = DateTime.fromMillis(left, { zone }),
          date = (
            params.windowTo <= params.windowFrom && local.toFormat('HH:mm') < params.windowFrom
              ? local.minus({ days: 1 })
              : local
          ).toISODate()!,
          right = Math.min(+now, +local.plus({ days: 1 }).startOf('day')),
          { start, end } = automationWindow(params, date, zone),
          minutes = Math.max(0, Math.min(right, +end) - Math.max(left, +start)) / 60000;
        if (minutes)
          await tx.automationRuntimeDay.upsert({
            where: { ruleId_date: { ruleId: rule.id, date } },
            create: { ruleId: rule.id, date, minutes },
            update: { minutes: { increment: minutes } },
          });
        if (minutes && params.planning === 'deadline' && params.deadline) {
          const taskMinutes =
            Math.max(
              0,
              Math.min(right, +end, Date.parse(params.deadline)) -
                Math.max(left, +start, +(rule.taskStartedAt ?? rule.createdAt)),
            ) / 60000;
          if (taskMinutes)
            await tx.automationRule.update({
              where: { id: rule.id },
              data: { taskCompletedMinutes: { increment: taskMinutes } },
            });
        }
        left = right;
      }
    }
    const meterId = params.energyEntityId ?? rule.entityId,
      powerId = params.powerEntityId ?? rule.entityId;
    const meter = entities.find((e) => e.id === meterId),
      power = entities.find((e) => e.id === powerId);
    const sample =
      meter?.energyKwh !== null && meter?.energyKwh !== undefined
        ? meter
        : params.energyEntityId
          ? null
          : power;
    if (!sample?.available) continue;
    const previous = await tx.homeEntity.findUnique({
      where: { integrationId_entityId: { integrationId: integration.id, entityId: sample.id } },
    });
    const old = homeEntitySchema.safeParse(previous?.data);
    if (!previous || !old.success || !old.data.available) continue;
    const elapsed = (+now - +previous.observedAt) / 3600000;
    if (elapsed <= 0) continue;
    const isMeter = sample.energyKwh !== null && old.data.energyKwh !== null;
    const kwh = isMeter
      ? sample.energyKwh! - old.data.energyKwh!
      : sample.powerW !== null && old.data.powerW !== null && elapsed <= 5 / 60
        ? ((sample.powerW + old.data.powerW) / 2 / 1000) * elapsed
        : null;
    if (kwh === null || kwh < 0 || kwh > 100 * elapsed || elapsed > 24) continue;
    let from = +previous.observedAt;
    while (from < +now) {
      const local = DateTime.fromMillis(from, { zone }),
        date = local.toISODate()!,
        to = Math.min(+now, +local.plus({ days: 1 }).startOf('day'));
      const amount = (kwh * (to - from)) / (+now - +previous.observedAt);
      const candidates = await tx.automationPlan.findMany({
          where: { ruleId: rule.id, date: { in: [date, local.minus({ days: 1 }).toISODate()!] } },
        }),
        row = candidates.find((p) =>
          storedAutomationPlan
            .parse(p.payload)
            .prices.some((s) => Date.parse(s.from) <= from && Date.parse(s.to) > from),
        ),
        plan = storedAutomationPlan.safeParse(row?.payload);
      let weighted = 0,
        covered = 0,
        shifted = 0;
      if (plan.success && elapsed <= 5 / 60)
        for (const slot of plan.data.prices) {
          if (slot.source === 'forecast') continue;
          const left = Math.max(from, Date.parse(slot.from)),
            right = Math.min(to, Date.parse(slot.to));
          if (right <= left) continue;
          weighted += slot.finalCentsKwh * (right - left);
          covered += right - left;
          for (const interval of plan.data.data.intervals)
            shifted += Math.max(
              0,
              Math.min(right, Date.parse(interval.to)) - Math.max(left, Date.parse(interval.from)),
            );
        }
      const priced = covered === to - from && plan.success,
        baselined = priced && plan.data.baseline !== null;
      const delta = {
        kwh: amount,
        shiftedKwh: priced ? (amount * shifted) / (to - from) : 0,
        costEur: priced ? (amount * weighted) / (to - from) / 100 : 0,
        uniformCostEur: baselined ? (amount * plan.data.baseline!) / 100 : 0,
        unpricedKwh: priced ? 0 : amount,
        unbaselinedKwh: baselined ? 0 : amount,
        meterReadings: isMeter ? 1 : 0,
        powerReadings: isMeter ? 0 : 1,
        coverageMinutes: (to - from) / 60000,
      };
      await tx.automationEnergyDay.upsert({
        where: { ruleId_date: { ruleId: rule.id, date } },
        create: { ruleId: rule.id, date, ...delta },
        update: Object.fromEntries(
          Object.entries(delta).map(([key, value]) => [key, { increment: value }]),
        ),
      });
      from = to;
    }
  }
}
