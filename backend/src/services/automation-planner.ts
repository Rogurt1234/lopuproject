import { DateTime } from 'luxon';
import type { AutomationParams, AutomationSchedule } from '../api/home-types.js';
export type AutomationPrice = {
  from: string;
  to: string;
  finalCentsKwh: number;
  source?: 'official' | 'forecast';
};
export function automationSlots(prices: AutomationPrice[], start: number, end: number) {
  const slots: (AutomationPrice & { source: 'official' | 'forecast' })[] = [];
  for (const price of prices) {
    const from = Date.parse(price.from),
      to = Date.parse(price.to);
    if (
      !Number.isFinite(from) ||
      !Number.isFinite(to) ||
      !Number.isFinite(price.finalCentsKwh) ||
      to <= from ||
      to - from > 3600000
    )
      continue;
    for (let t = from; t < to; t += 900000) {
      const next = Math.min(to, t + 900000);
      if (next - t === 900000 && t >= start && next <= end)
        slots.push({
          from: new Date(t).toISOString(),
          to: new Date(next).toISOString(),
          finalCentsKwh: price.finalCentsKwh,
          source: price.source ?? 'official',
        });
    }
  }
  return slots.sort((a, b) => a.from.localeCompare(b.from));
}
type PlanInput = {
  id: string;
  kind: 'cheapest_hours' | 'charge' | 'price_limit';
  params: AutomationParams;
};
export function automationWindow(params: AutomationParams, date: string, timezone: string) {
  const start = DateTime.fromISO(date, { zone: timezone }).set({
      hour: Number(params.windowFrom.slice(0, 2)),
      minute: Number(params.windowFrom.slice(3)),
      second: 0,
      millisecond: 0,
    }),
    end = (params.windowTo <= params.windowFrom ? start.plus({ days: 1 }) : start).set({
      hour: Number(params.windowTo.slice(0, 2)),
      minute: Number(params.windowTo.slice(3)),
    });
  return { start, end };
}
export function planAutomation(
  rule: PlanInput,
  date: string,
  timezone: string,
  prices: AutomationPrice[],
  stale = false,
  progress: { notBefore?: string; completedMinutes?: number } = {},
): AutomationSchedule {
  const now = new Date().toISOString(),
    base = {
      basis: 'official' as const,
      tentative: false,
      deadline: null,
      modelVersion: null,
      ruleId: rule.id,
      date,
      timezone,
      status: 'unavailable' as const,
      reason: 'PRICES_UNAVAILABLE',
      intervals: [],
      expectedKwh: null,
      totalCostEur: null,
      uniformCostEur: null,
      expectedSavingsEur: null,
      updatedAt: now,
      stale,
    };
  const { start, end } = automationWindow(rule.params, date, timezone);
  if (!start.isValid || !end.isValid) return { ...base, reason: 'INVALID_WINDOW' };
  let slots = automationSlots(prices, +start, +end);
  if (!slots.length || new Set(slots.map((s) => s.from)).size !== slots.length) return base;
  const expectedStart = Math.ceil(+start / 900000) * 900000,
    expectedEnd = Math.floor(+end / 900000) * 900000;
  if (
    Date.parse(slots[0]!.from) !== expectedStart ||
    Date.parse(slots.at(-1)!.to) !== expectedEnd ||
    slots.some((s, i) => i > 0 && slots[i - 1]!.to !== s.from)
  )
    return base;
  const baseline = slots.reduce((sum, s) => sum + s.finalCentsKwh, 0) / slots.length;
  if (progress.notBefore)
    slots = slots.filter((s) => Date.parse(s.from) >= Date.parse(progress.notBefore!));
  const requestedMinutes =
      rule.kind === 'cheapest_hours'
        ? (rule.params.hours ?? 0) * 60
        : rule.kind === 'charge'
          ? rule.params.powerKw
            ? ((rule.params.targetKwh ?? 0) / rule.params.powerKw) * 60
            : Infinity
          : 0,
    needed = Math.ceil(
      Math.max(
        0,
        requestedMinutes - (progress.completedMinutes ?? 0),
        rule.params.minOnMinutesPerDay - (progress.completedMinutes ?? 0),
      ) / 15,
    ),
    runMax = Math.floor(rule.params.maxRuntimeMinutes / 15);
  if (!Number.isFinite(needed) || needed > slots.length || runMax < 1)
    return { ...base, reason: 'CONSTRAINTS_INFEASIBLE' };
  const memo = new Map<string, { cost: number; selected: number[] }>();
  function choose(index: number, left: number, run: number): { cost: number; selected: number[] } {
    if (!left) return { cost: 0, selected: [] };
    if (index >= slots.length || slots.length - index < left)
      return { cost: Infinity, selected: [] };
    const key = [index, left, run].join(':'),
      stored = memo.get(key);
    if (stored) return stored;
    const skip = choose(index + 1, left, 0);
    let best = skip;
    if (run < runMax) {
      const next = choose(index + 1, left - 1, run + 1),
        cost = next.cost + slots[index]!.finalCentsKwh;
      if (cost <= best.cost) best = { cost, selected: [index, ...next.selected] };
    }
    memo.set(key, best);
    return best;
  }
  const selected = choose(0, needed, 0);
  if (!Number.isFinite(selected.cost)) return { ...base, reason: 'CONSTRAINTS_INFEASIBLE' };
  const intervals: AutomationSchedule['intervals'] = [];
  for (const index of selected.selected) {
    const slot = slots[index]!,
      last = intervals.at(-1),
      reason =
        rule.kind === 'price_limit'
          ? ('minimum_runtime' as const)
          : rule.params.priceLimitCentsKwh !== null &&
              slot.finalCentsKwh > rule.params.priceLimitCentsKwh
            ? ('minimum_runtime' as const)
            : ('cheapest' as const);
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
  const power = rule.params.powerKw;
  for (const interval of intervals) {
    const hours = (Date.parse(interval.to) - Date.parse(interval.from)) / 3600000;
    interval.kwh = power === null ? null : hours * power;
    interval.costEur =
      interval.kwh === null ? null : (interval.kwh * interval.avgFinalCentsKwh) / 100;
  }
  const expectedKwh = power === null ? null : needed * 0.25 * power,
    totalCostEur = expectedKwh === null ? null : intervals.reduce((sum, s) => sum + s.costEur!, 0),
    uniformCostEur = expectedKwh === null ? null : (expectedKwh * baseline) / 100;
  return {
    ...base,
    status: 'planned',
    reason: null,
    intervals,
    expectedKwh,
    totalCostEur,
    uniformCostEur,
    expectedSavingsEur:
      totalCostEur === null || uniformCostEur === null ? null : uniformCostEur - totalCostEur,
  };
}
