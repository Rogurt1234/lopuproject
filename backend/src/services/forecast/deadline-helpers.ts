import { DateTime } from 'luxon';
import type { storedAutomationPlan } from '../home-energy.js';
export type Plan = ReturnType<typeof storedAutomationPlan.parse>;
export function deadlineDate(params: { windowFrom: string; windowTo: string }, at: DateTime) {
  return (
    params.windowTo <= params.windowFrom && at.toFormat('HH:mm') < params.windowFrom
      ? at.minus({ days: 1 })
      : at
  ).toISODate()!;
}
export function slicePlan(full: Plan, date: string, zone: string): Plan {
  const start = DateTime.fromISO(date, { zone }),
    end = start.plus({ days: 1 }),
    intervals = full.data.intervals.flatMap((row) => {
      const from = Math.max(+start, Date.parse(row.from)),
        to = Math.min(+end, Date.parse(row.to));
      if (to <= from) return [];
      const ratio = (to - from) / (Date.parse(row.to) - Date.parse(row.from));
      return [
        {
          ...row,
          from: new Date(from).toISOString(),
          to: new Date(to).toISOString(),
          kwh: row.kwh === null ? null : row.kwh * ratio,
          costEur: row.costEur === null ? null : row.costEur * ratio,
        },
      ];
    }),
    sum = (key: 'kwh' | 'costEur') =>
      intervals.length && intervals.some((row) => row[key] === null)
        ? null
        : intervals.reduce((total, row) => total + (row[key] ?? 0), 0),
    kwh = sum('kwh'),
    cost = sum('costEur'),
    ratio = full.data.expectedKwh ? (kwh === null ? null : kwh / full.data.expectedKwh) : 0,
    uniform =
      ratio === null || full.data.uniformCostEur === null ? null : full.data.uniformCostEur * ratio;
  return {
    ...full,
    data: {
      ...full.data,
      date,
      intervals,
      expectedKwh: kwh,
      totalCostEur: cost,
      uniformCostEur: uniform,
      expectedSavingsEur: cost === null || uniform === null ? null : uniform - cost,
    },
    prices: full.prices.filter(
      (row) => Date.parse(row.from) >= +start && Date.parse(row.to) <= +end,
    ),
  };
}
