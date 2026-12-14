import { deadlineDate, slicePlan, type Plan } from './deadline-helpers.js';
import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import type { AutomationRule } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { automationParamsSchema, type AutomationSchedule } from '../../api/home-types.js';
import { getPreferences } from '../preferences.js';
import { getElectricity } from '../electricity.js';
import { priceFinal, energySettings } from '../energy.js';
import {
  automationSlots,
  automationWindow,
  planAutomation,
  type AutomationPrice,
} from '../automation-planner.js';
import { storedAutomationPlan } from '../home-energy.js';
import { automationChanged } from '../automations.js';
import { officialElectricityPrices } from './official.js';
import { getElectricityForecast } from './read.js';
import { optimizeDeadline, type OptimizationInput } from './optimizer.js';
export async function buildDeadlinePlan(row: AutomationRule, date?: string): Promise<Plan> {
  const params = automationParamsSchema.parse(row.params),
    preferences = await getPreferences(row.userId),
    zone = preferences.location.timezone,
    now = DateTime.now().setZone(zone),
    deadline = DateTime.fromISO(params.deadline!, { zone }),
    taskStart = DateTime.fromJSDate(row.taskStartedAt ?? row.createdAt, { zone }),
    day = taskStart.toISODate()!,
    old = await db.automationPlan.findUnique({
      where: { ruleId_date: { ruleId: row.id, date: '@deadline' } },
    }),
    prior = storedAutomationPlan.safeParse(old?.payload),
    relay = await db.homeEntity.findUnique({
      where: {
        integrationId_entityId: { integrationId: row.integrationId, entityId: row.entityId },
      },
    }),
    alreadyActive =
      prior.success &&
      prior.data.data.intervals.some(
        (interval) => Date.parse(interval.from) <= +now && Date.parse(interval.to) > +now,
      ),
    on = Boolean(relay?.onSinceAt && Date.now() - +relay.observedAt < 90000),
    notBefore =
      (on || alreadyActive ? Math.floor(+now / 900000) : Math.ceil(+now / 900000)) * 900000;
  const base: AutomationSchedule = {
    ruleId: row.id,
    date: day,
    timezone: zone,
    status: 'unavailable',
    reason: 'PRICES_UNAVAILABLE',
    basis: 'unavailable',
    tentative: false,
    deadline: params.deadline,
    modelVersion: null,
    intervals: [],
    expectedKwh: null,
    totalCostEur: null,
    uniformCostEur: null,
    expectedSavingsEur: null,
    updatedAt: new Date().toISOString(),
    stale: false,
  };
  if (!deadline.isValid || +deadline <= +now) {
    const targetMinutes =
        (row.kind === 'charge' ? params.targetKwh! / params.powerKw! : params.hours!) * 60,
      missed = row.taskCompletedMinutes < targetMinutes;
    const data = {
      ...base,
      date: date ?? day,
      status: missed ? ('unavailable' as const) : ('planned' as const),
      reason: missed ? 'DEADLINE_MISSED' : 'DEADLINE_PASSED',
      basis: 'official' as const,
      expectedKwh: 0,
      totalCostEur: 0,
      uniformCostEur: 0,
      expectedSavingsEur: 0,
    };
    return { data, prices: [], baseline: null };
  }
  let stale = false;
  for (const name of ['today', 'tomorrow'] as const)
    try {
      stale = (await getElectricity(name, row.userId)).stale || stale;
    } catch {
      stale = true;
    }
  const first = now.startOf('day').minus({ days: 1 }),
    end = deadline.plus({ days: 1 }),
    raw = await officialElectricityPrices(first.toJSDate(), end.toJSDate()),
    settings = await energySettings(row.userId),
    final = raw.length ? (await priceFinal(raw, settings, first.toJSDate())).prices : [];
  let prices: AutomationPrice[] = final.map((slot) => ({
      from: slot.from,
      to: slot.to,
      finalCentsKwh: slot.finalCentsKwh,
      source: 'official',
    })),
    modelVersion: string | null = null;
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
  const all = automationSlots(prices, +first, +end),
    byTime = new Map(all.map((slot) => [slot.from, slot])),
    slots: AutomationPrice[] = [],
    groups: number[] = [],
    minimum: Record<string, number> = {},
    groupDates: string[] = [],
    runtime = new Map(
      (
        await db.automationRuntimeDay.findMany({
          where: { ruleId: row.id, date: { gte: taskStart.minus({ days: 1 }).toISODate()! } },
        })
      ).map((value) => [value.date, value.minutes]),
    );
  let complete = true;
  for (
    let at = Math.max(notBefore, Math.ceil(+taskStart / 900000) * 900000);
    at + 900000 <= +deadline;
    at += 900000
  ) {
    const local = DateTime.fromMillis(at, { zone }),
      windowDate = deadlineDate(params, local),
      bounds = automationWindow(params, windowDate, zone);
    if (at < +bounds.start || at + 900000 > +bounds.end) continue;
    let group = groupDates.indexOf(windowDate);
    if (group < 0) {
      group = groupDates.length;
      groupDates.push(windowDate);
      minimum[String(group)] = Math.ceil(
        Math.max(0, params.minOnMinutesPerDay - (runtime.get(windowDate) ?? 0)) / 15,
      );
    }
    const slot = byTime.get(new Date(at).toISOString());
    if (!slot) {
      complete = false;
      continue;
    }
    slots.push(slot);
    groups.push(group);
  }
  const requested =
      (row.kind === 'charge' ? params.targetKwh! / params.powerKw! : params.hours!) * 60,
    needed = Math.max(
      Math.ceil(Math.max(0, requested - row.taskCompletedMinutes) / 15),
      Object.values(minimum).reduce((sum, value) => sum + value, 0),
    ),
    maxRun = Math.floor(params.maxRuntimeMinutes / 15),
    firstSlot = slots[0],
    initialRun =
      on && firstSlot && Date.parse(firstSlot.from) <= +now && Date.parse(firstSlot.to) > +now
        ? Math.min(
            maxRun,
            Math.max(0, Math.ceil((Date.parse(firstSlot.from) - +relay!.onSinceAt!) / 900000)),
          )
        : 0,
    input: OptimizationInput = {
      prices: slots.map((slot) => slot.finalCentsKwh),
      groups,
      contiguous: slots.map((slot, i) => i > 0 && slots[i - 1]!.to === slot.from),
      minimum,
      needed,
      maxRun,
      initialRun,
    },
    fingerprint = createHash('sha256')
      .update(JSON.stringify({ input, slots, params, complete, stale, modelVersion, version: 1 }))
      .digest('hex');
  if (old?.fingerprint === fingerprint && prior.success)
    return date ? slicePlan(prior.data, date, zone) : prior.data;
  let data: AutomationSchedule = { ...base, modelVersion, stale },
    baseline: number | null = null,
    storedPrices: AutomationPrice[] = slots;
  try {
    if (!complete) throw new Error('FUTURE_PRICES_UNAVAILABLE');
    const result = await optimizeDeadline(input);
    if (result.status !== 'planned') throw new Error(result.reason ?? 'OPTIMIZER_UNAVAILABLE');
    const chosen = new Set(result.selected),
      intervals: AutomationSchedule['intervals'] = [],
      usedMinimum: Record<string, number> = {};
    for (let i = 0; i < slots.length; i++)
      if (chosen.has(i)) {
        const slot = slots[i]!,
          group = String(groups[i]!),
          minimumRuntime = (usedMinimum[group] ?? 0) < (minimum[group] ?? 0);
        usedMinimum[group] = (usedMinimum[group] ?? 0) + 1;
        const reason = minimumRuntime ? ('minimum_runtime' as const) : ('cheapest' as const),
          last = intervals.at(-1);
        if (last && last.to === slot.from && last.reason === reason) {
          const quarters = (Date.parse(last.to) - Date.parse(last.from)) / 900000;
          last.avgFinalCentsKwh =
            (last.avgFinalCentsKwh * quarters + slot.finalCentsKwh) / (quarters + 1);
          last.to = slot.to;
        } else
          intervals.push({
            from: slot.from,
            to: slot.to,
            avgFinalCentsKwh: slot.finalCentsKwh,
            kwh: null,
            costEur: null,
            reason,
          });
      }
    for (const interval of intervals) {
      interval.kwh =
        params.powerKw === null
          ? null
          : ((Date.parse(interval.to) - Date.parse(interval.from)) / 3600000) * params.powerKw;
      interval.costEur =
        interval.kwh === null ? null : (interval.kwh * interval.avgFinalCentsKwh) / 100;
    }
    const average = slots.length
        ? slots.reduce((sum, slot) => sum + slot.finalCentsKwh, 0) / slots.length
        : 0,
      kwh = params.powerKw === null ? null : needed * 0.25 * params.powerKw,
      cost = kwh === null ? null : intervals.reduce((sum, interval) => sum + interval.costEur!, 0),
      uniform = kwh === null ? null : (kwh * average) / 100,
      forecast = slots.some((slot) => slot.source === 'forecast');
    data = {
      ...data,
      status: 'planned',
      reason: null,
      basis: forecast
        ? slots.every((slot) => slot.source === 'forecast')
          ? 'forecast'
          : 'mixed'
        : 'official',
      tentative: forecast,
      intervals,
      expectedKwh: kwh,
      totalCostEur: cost,
      uniformCostEur: uniform,
      expectedSavingsEur: cost === null || uniform === null ? null : uniform - cost,
    };
    baseline = forecast ? null : average;
  } catch (error) {
    const windowDate = deadlineDate(params, now),
      bounds = automationWindow(params, windowDate, zone),
      fallback = planAutomation(
        { id: row.id, kind: 'price_limit', params },
        windowDate,
        zone,
        all.filter((slot) => slot.source === 'official'),
        stale,
        {
          notBefore: new Date(notBefore).toISOString(),
          completedMinutes: runtime.get(windowDate) ?? 0,
        },
      );
    if (
      params.minOnMinutesPerDay > 0 &&
      +bounds.end <= +deadline &&
      fallback.status === 'planned' &&
      fallback.intervals.length
    ) {
      data = {
        ...fallback,
        status: 'partial',
        reason:
          error instanceof Error && error.message === 'FUTURE_PRICES_UNAVAILABLE'
            ? 'FUTURE_PRICES_UNAVAILABLE_MINIMUM_ONLY'
            : 'OPTIMIZER_UNAVAILABLE_MINIMUM_ONLY',
        basis: 'official',
        tentative: false,
        deadline: params.deadline,
        modelVersion,
      };
      storedPrices = all.filter(
        (slot) =>
          slot.source === 'official' &&
          Date.parse(slot.from) >= +bounds.start &&
          Date.parse(slot.to) <= +bounds.end,
      );
      baseline = storedPrices.length
        ? storedPrices.reduce((sum, slot) => sum + slot.finalCentsKwh, 0) / storedPrices.length
        : null;
    } else
      data.reason =
        error instanceof Error &&
        /^(FUTURE_PRICES_UNAVAILABLE|CONSTRAINTS_INFEASIBLE|DAILY_MINIMUM_INFEASIBLE)$/.test(
          error.message,
        )
          ? error.message
          : 'OPTIMIZER_UNAVAILABLE';
  }
  const payload = storedAutomationPlan.parse({ data, prices: storedPrices, baseline }),
    daily: Record<string, Plan> = {};
  for (let current = now.startOf('day'); +current < +deadline; current = current.plus({ days: 1 }))
    daily[current.toISODate()!] = slicePlan(payload, current.toISODate()!, zone);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.automationPlan.upsert({
        where: { ruleId_date: { ruleId: row.id, date: '@deadline' } },
        create: { ruleId: row.id, date: '@deadline', fingerprint, payload },
        update: { fingerprint, payload },
      });
      for (const [date, value] of Object.entries(daily))
        await tx.automationPlan.upsert({
          where: { ruleId_date: { ruleId: row.id, date } },
          create: { ruleId: row.id, date, fingerprint, payload: value },
          update: { fingerprint, payload: value },
        });
    }),
  );
  await automationChanged(row, 'schedule');
  return date ? slicePlan(payload, date, zone) : payload;
}
