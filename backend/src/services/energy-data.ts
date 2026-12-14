import { DateTime } from 'luxon';
import { createHash } from 'node:crypto';
import { singleFlight } from './cache.js';
import { db } from '../db/client.js';
import { calendarNow, ZONE } from '../lib/time.js';
import { AppError } from '../lib/errors.js';
import {
  energySettings,
  priceFinal,
  finalWindow,
  monthlyNetwork,
  type FinalSlot,
} from './energy.js';
import { getElectricity } from './electricity.js';
import { officialElectricityPrices } from './forecast/official.js';
import { getElectricityForecast } from './forecast/read.js';
import { bestForecastWindows } from './forecast/outlook.js';
import { completeRange } from './forecast/merge.js';
import { networkSchema, type EnergySettings } from '../api/energy-types.js';
import {
  nowSummarySchema,
  electricityMonthSchema,
  electricityPlanSchema,
} from '../api/data-finalisation-types.js';
import type { ForecastData } from '../api/forecast-types.js';
import { assertUserFeature } from './flags/index.js';

const roundEur = (value: number) => Math.round(value * 100) / 100;
type TimedPrice = { from: string; to: string; finalCentsKwh: number };
export function weightedFinal(rows: TimedPrice[], from: number, to: number) {
  let duration = 0,
    total = 0;
  for (const row of rows) {
    const length = Math.max(
      0,
      Math.min(to, Date.parse(row.to)) - Math.max(from, Date.parse(row.from)),
    );
    duration += length;
    total += row.finalCentsKwh * length;
  }
  return { average: duration ? total / duration : null, hours: duration / 3600000 };
}
export function relativePriceLevel(price: number, average: number | null) {
  if (average === null) return null;
  const difference = price - average,
    threshold = Math.max(Math.abs(average) * 0.2, 2);
  return difference <= -threshold
    ? ('cheap' as const)
    : difference >= threshold
      ? ('expensive' as const)
      : ('normal' as const);
}
const changePct = (value: number, reference: number | null) =>
  reference === null || Math.abs(reference) < 0.000001
    ? null
    : ((value - reference) / Math.abs(reference)) * 100;
export async function energyPackageDisplay(
  settings: EnergySettings,
  at = calendarNow().toJSDate(),
) {
  const row = await db.networkTariff.findFirst({
    where: {
      operator: settings.operator,
      package: settings.package,
      validFrom: { lte: at },
      OR: [{ validTo: null }, { validTo: { gt: at } }],
    },
    orderBy: { validFrom: 'desc' },
  });
  if (!row) throw new AppError(503, 'TARIFF_UNAVAILABLE', 'No verified network package applies.');
  return {
    operator: row.operator,
    operatorName: row.operatorName,
    package: row.package,
    packageName: row.packageName,
    displayName: row.operatorName + ' ' + row.packageName,
  };
}
async function refreshCurrentPrices(userId?: string, settings?: EnergySettings) {
  const results = await Promise.allSettled([
    getElectricity('today', userId, settings),
    getElectricity('tomorrow', userId, settings),
  ]);
  return {
    stale: results.some((row) => row.status === 'rejected' || row.value.stale),
    updatedAt:
      results
        .flatMap((row) => (row.status === 'fulfilled' ? [row.value.updatedAt] : []))
        .sort()[0] ?? new Date().toISOString(),
  };
}
function reference(rows: FinalSlot[], from: DateTime, to: DateTime, current: FinalSlot | null) {
  const mean = weightedFinal(rows, +from, +to);
  return {
    averageFinalCentsKwh: mean.average,
    differencePct: current ? changePct(current.finalCentsKwh, mean.average) : null,
    level: current ? relativePriceLevel(current.finalCentsKwh, mean.average) : null,
    coveredHours: mean.hours,
    expectedHours: (+to - +from) / 3600000,
  };
}
type NowSummary = ReturnType<typeof nowSummarySchema.parse>;
const summarySnapshots = new Map<string, { value: NowSummary; expiresAt: number }>();
const summaryContexts = new Map<string, { settings: EnergySettings; usedAt: number }>();
let summaryGeneration = 0;
export function invalidateEnergySummaries() {
  summarySnapshots.clear();
  summaryContexts.clear();
  summaryGeneration++;
}
export async function electricityNowSummary(userId?: string, override?: EnergySettings) {
  await assertUserFeature('data.electricity', userId);
  const settings = await energySettings(userId, override),
    now = calendarNow().setZone(ZONE),
    fingerprint = createHash('sha256').update(JSON.stringify(settings)).digest('hex');
  const key = [false, null, fingerprint, Math.floor(+now / 900000)].join(':');
  if (summaryContexts.size >= 500 && !summaryContexts.has(fingerprint))
    summaryContexts.delete(summaryContexts.keys().next().value!);
  summaryContexts.set(fingerprint, { settings, usedAt: Date.now() });
  let cached = summarySnapshots.get(key);
  if (!cached || cached.expiresAt <= Date.now()) {
    const generation = summaryGeneration;
    const value = await singleFlight('now-summary:' + key, () =>
      buildElectricityNowSummary(userId, settings),
    );
    cached = { value, expiresAt: Date.now() + 60000 };
    if (generation === summaryGeneration) {
      if (summarySnapshots.size >= 1000)
        summarySnapshots.delete(summarySnapshots.keys().next().value!);
      summarySnapshots.set(key, cached);
    }
  }
  const value = cached.value;
  return {
    ...value,
    now: now.toISO()!,
    nextCheaper: value.nextCheaper
      ? {
          ...value.nextCheaper,
          minutesUntil: Math.max(0, Math.ceil((Date.parse(value.nextCheaper.from) - +now) / 60000)),
        }
      : null,
    tomorrow: {
      ...value.tomorrow,
      minutesUntilExpected: value.tomorrow.published
        ? 0
        : Math.max(0, Math.ceil((Date.parse(value.tomorrow.expectedAt) - +now) / 60000)),
    },
  };
}
export async function precomputeElectricitySummaries() {
  await electricityNowSummary();
  for (const [key, context] of summaryContexts) {
    if (context.usedAt < Date.now() - 900000) {
      summaryContexts.delete(key);
      continue;
    }
    try {
      await electricityNowSummary(undefined, context.settings);
      const current = summaryContexts.get(key);
      if (current) current.usedAt = context.usedAt;
    } catch {
      summaryContexts.delete(key);
    }
  }
  return { contexts: summaryContexts.size };
}
async function buildElectricityNowSummary(userId?: string, override?: EnergySettings) {
  await assertUserFeature('data.electricity', userId);
  const now = calendarNow().setZone(ZONE),
    today = now.startOf('day'),
    tomorrow = today.plus({ days: 1 }),
    end = tomorrow.plus({ days: 1 }),
    historyStart = today.minus({ days: 30 });
  const settings = await energySettings(userId, override),
    refresh = await refreshCurrentPrices(userId, settings);
  const raw = await officialElectricityPrices(historyStart.toJSDate(), end.toJSDate());
  const priced = await priceFinal(raw, settings, historyStart.toJSDate());
  const current =
    priced.prices.find((row) => Date.parse(row.from) <= +now && Date.parse(row.to) > +now) ?? null;
  const comparison = {
    today: reference(priced.prices, today, tomorrow, current),
    last30Days: reference(priced.prices, historyStart, today, current),
  };
  const levels = Object.values(comparison).map((row) => row.level);
  const level = !current
    ? null
    : levels.every((value) => value === 'cheap')
      ? 'cheap'
      : levels.every((value) => value === 'expensive')
        ? 'expensive'
        : 'normal';
  const tomorrowRows = priced.prices.filter(
    (row) => Date.parse(row.from) >= +tomorrow && Date.parse(row.to) <= +end,
  );
  const published = completeRange(tomorrowRows, tomorrow.toJSDate(), end.toJSDate());
  const average = published ? weightedFinal(tomorrowRows, +tomorrow, +end).average : null;
  const difference =
    average === null ? null : changePct(average, comparison.today.averageFinalCentsKwh);
  const expected = today.set({ hour: 14, minute: 45 });
  const next = priced.prices.find(
    (row) =>
      current &&
      Date.parse(row.from) >= Math.max(+now, Date.parse(current.to)) &&
      row.finalCentsKwh < current.finalCentsKwh - 0.000001,
  );
  const warnings = [
    ...(comparison.last30Days.coveredHours + 0.001 < comparison.last30Days.expectedHours
      ? ['PARTIAL_30_DAY_PRICE_HISTORY']
      : []),
    ...(comparison.today.coveredHours + 0.001 < comparison.today.expectedHours
      ? ['PARTIAL_TODAY_PRICES']
      : []),
  ];
  const label = published
    ? difference === null
      ? { et: 'Homsed hinnad on avaldatud.', en: 'Tomorrow’s prices are published.' }
      : difference < 0
        ? {
            et: `Homme on elekter keskmiselt ${Math.abs(difference).toFixed(1).replace('.', ',')}% odavam.`,
            en: `Tomorrow electricity is ${Math.abs(difference).toFixed(1)}% cheaper on average.`,
          }
        : {
            et: `Homme on elekter keskmiselt ${difference.toFixed(1).replace('.', ',')}% kallim.`,
            en: `Tomorrow electricity is ${difference.toFixed(1)}% more expensive on average.`,
          }
    : {
        et: 'Homseid hindu pole veel avaldatud.',
        en: 'Tomorrow’s prices have not been published yet.',
      };
  return nowSummarySchema.parse({
    now: now.toUTC().toISO(),
    package: await energyPackageDisplay(settings, now.toJSDate()),
    current,
    level,
    comparison,
    nextCheaper: next
      ? {
          from: next.from,
          to: next.to,
          finalCentsKwh: next.finalCentsKwh,
          minutesUntil: Math.max(0, Math.ceil((Date.parse(next.from) - +now) / 60000)),
        }
      : null,
    cheapestWindow: finalWindow(
      priced.prices.filter(
        (row) => Date.parse(row.from) >= +today && Date.parse(row.to) <= +tomorrow,
      ),
      3,
    ),
    tomorrow: {
      published,
      averageFinalCentsKwh: average,
      changePct: difference,
      text: label,
      expectedAt: expected.toUTC().toISO(),
      minutesUntilExpected: published ? 0 : Math.max(0, Math.ceil((+expected - +now) / 60000)),
    },
    warnings,
    available: Boolean(current),
    reason: current ? null : 'CURRENT_PRICE_UNAVAILABLE',
    updatedAt: refresh.updatedAt,
    stale: refresh.stale,
  });
}
export async function proratedFixedCosts(
  settings: EnergySettings,
  from: DateTime,
  to: DateTime,
  monthEnd: DateTime,
) {
  const [networks, vats] = await Promise.all([
    db.networkTariff.findMany({
      where: {
        operator: settings.operator,
        package: settings.package,
        validFrom: { lte: to.toJSDate() },
        OR: [{ validTo: null }, { validTo: { gt: from.toJSDate() } }],
      },
    }),
    db.tariffComponent.findMany({
      where: {
        code: 'vat',
        validFrom: { lte: to.toJSDate() },
        OR: [{ validTo: null }, { validTo: { gt: from.toJSDate() } }],
      },
    }),
  ]);
  const boundaries = [
    ...new Set([
      +from,
      +to,
      ...[...networks, ...vats].flatMap((row) => [
        +row.validFrom,
        ...(row.validTo ? [+row.validTo] : []),
      ]),
    ]),
  ]
    .filter((time) => time >= +from && time <= +to)
    .sort((a, b) => a - b);
  let cost = 0;
  for (let i = 0; i < boundaries.length - 1; i++) {
    const at = boundaries[i]!,
      end = boundaries[i + 1]!;
    const row = networks.find(
        (value) => +value.validFrom <= at && (!value.validTo || +value.validTo > at),
      ),
      vat = vats.find((value) => +value.validFrom <= at && (!value.validTo || +value.validTo > at));
    if (!row || !vat)
      throw new AppError(503, 'TARIFF_UNAVAILABLE', 'Verified monthly fixed costs are incomplete.');
    const { verifiedAt: _, ...network } = row;
    const tariff = networkSchema.parse({
      ...network,
      validFrom: row.validFrom.toISOString(),
      validTo: row.validTo?.toISOString() ?? null,
    });
    cost +=
      (monthlyNetwork(tariff, settings) * (1 + vat.valueExVat / 100) * (end - at)) /
      (+monthEnd - +from);
  }
  return cost;
}
export async function electricityMonth(userId?: string, override?: EnergySettings) {
  await assertUserFeature('data.electricity', userId);
  const now = calendarNow().setZone(ZONE),
    start = now.startOf('month'),
    end = start.plus({ months: 1 }),
    settings = await energySettings(userId, override);
  const raw = await officialElectricityPrices(start.toJSDate(), now.toJSDate());
  const [actual, spot, fixedCosts, monthly] = await Promise.all([
    priceFinal(raw, settings, start.toJSDate()),
    priceFinal(raw, { ...settings, contract: 'spot' }, start.toJSDate()),
    proratedFixedCosts(settings, start, now, end),
    priceFinal([], settings, now.toJSDate()),
  ]);
  const mean = weightedFinal(actual.prices, +start, +now),
    spotMean = weightedFinal(spot.prices, +start, +now),
    expectedHours = (+now - +start) / 3600000;
  const consumption =
    settings.monthlyConsumptionKwh === null
      ? null
      : (settings.monthlyConsumptionKwh * (+now - +start)) / (+end - +start);
  const cost = (average: number | null) =>
    consumption === null || average === null
      ? null
      : roundEur((average * consumption) / 100 + fixedCosts);
  let comparison = null;
  if (settings.fixedPriceCentsKwh !== null) {
    const fixed = await priceFinal(raw, { ...settings, contract: 'fixed' }, start.toJSDate()),
      fixedMean = weightedFinal(fixed.prices, +start, +now),
      spotBill = cost(spotMean.average),
      fixedBill = cost(fixedMean.average),
      savings = spotBill === null || fixedBill === null ? null : roundEur(fixedBill - spotBill);
    comparison = {
      fixedOfferExVatCentsKwh: settings.fixedPriceCentsKwh,
      spotBillEur: spotBill,
      fixedBillEur: fixedBill,
      savingsWithSpotEur: savings,
      text:
        savings === null
          ? {
              et: 'Võrdluseks lisa kuutarbimise hinnang.',
              en: 'Add estimated monthly consumption for a bill comparison.',
            }
          : savings >= 0
            ? {
                et: `Börsilepingu hinnanguline kulu oleks ${savings.toFixed(2).replace('.', ',')} € väiksem.`,
                en: `The estimated spot-contract cost would be €${savings.toFixed(2)} lower.`,
              }
            : {
                et: `Börsilepingu hinnanguline kulu oleks ${Math.abs(savings).toFixed(2).replace('.', ',')} € suurem.`,
                en: `The estimated spot-contract cost would be €${Math.abs(savings).toFixed(2)} higher.`,
              },
    };
  }
  const warnings = [
    ...(mean.hours + 0.001 < expectedHours ? ['PARTIAL_MONTH_PRICE_HISTORY'] : []),
    ...(consumption === null ? ['MONTHLY_CONSUMPTION_NOT_SET'] : []),
  ];
  return electricityMonthSchema.parse({
    month: start.toFormat('yyyy-MM'),
    from: start.toUTC().toISO(),
    to: now.toUTC().toISO(),
    package: await energyPackageDisplay(settings, now.toJSDate()),
    averageFinalCentsKwh: mean.average,
    spotAverageFinalCentsKwh: spotMean.average,
    consumption: {
      monthlyKwh: settings.monthlyConsumptionKwh,
      estimatedMonthToDateKwh: consumption,
      basis: 'uniform-over-month-hours',
    },
    estimatedBillEur: cost(mean.average),
    variableCostsEur:
      mean.average === null || consumption === null
        ? null
        : roundEur((mean.average * consumption) / 100),
    fixedCostsEur: roundEur(fixedCosts),
    monthlyFixedCosts: monthly.monthlyFixedCosts,
    comparison,
    coverage: {
      coveredHours: mean.hours,
      expectedHours,
      complete: Math.abs(mean.hours - expectedHours) < 0.001,
    },
    warnings,
    available: mean.average !== null,
    reason: mean.average === null ? 'NO_PRICE_HISTORY' : null,
    updatedAt: new Date().toISOString(),
    stale: false,
  });
}
export async function electricityPlan(
  input: { hours: number; kwh?: number; days: number },
  userId?: string,
  override?: EnergySettings,
) {
  await assertUserFeature('data.electricity', userId);
  const now = calendarNow().setZone(ZONE),
    start = now.startOf('day'),
    end = start.plus({ days: input.days }),
    settings = await energySettings(userId, override);
  const results = await Promise.allSettled([
    getElectricity('today', userId, settings),
    input.days > 1
      ? getElectricityForecast(Math.min(7, input.days - 1), userId, true, settings)
      : Promise.resolve(null),
  ]);
  const today = results[0]!.status === 'fulfilled' ? results[0]!.value : null,
    future = results[1]!.status === 'fulfilled' ? results[1]!.value : null;
  const actual =
    today?.prices ??
    (
      await priceFinal(
        await officialElectricityPrices(start.toJSDate(), start.plus({ days: 1 }).toJSDate()),
        settings,
        start.toJSDate(),
      )
    ).prices;
  const cutoff = Math.ceil(+now / 900000) * 900000;
  const slots = [
    ...actual.flatMap((row) => {
      const quarters = [];
      for (let at = Date.parse(row.from); at < Date.parse(row.to); at += 900000)
        quarters.push({
          from: new Date(at).toISOString(),
          to: new Date(Math.min(at + 900000, Date.parse(row.to))).toISOString(),
          p10: row.price,
          p50: row.price,
          p90: row.price,
          finalCentsKwhP50: row.finalCentsKwh,
          confidence: 'high' as const,
          source: 'official' as const,
          modelVersion: null,
        });
      return quarters;
    }),
    ...(future?.slots ?? []),
  ].filter((row) => Date.parse(row.from) >= cutoff && Date.parse(row.to) <= +end);
  const missingDates: string[] = [];
  for (let day = start; +day < +end; day = day.plus({ days: 1 })) {
    const from = new Date(Math.max(+day, cutoff)),
      to = day.plus({ days: 1 }).toJSDate();
    if (
      +from < +to &&
      !completeRange(
        slots.filter((row) => Date.parse(row.from) >= +from && Date.parse(row.to) <= +to),
        from,
        to,
      )
    )
      missingDates.push(day.toISODate()!);
  }
  const data: ForecastData = {
    forecastAvailable: slots.some((row) => row.source === 'forecast'),
    area: 'ee',
    unit: 'EUR/MWh',
    timezone: ZONE,
    resolutionMinutes: null,
    modelVersion: future?.modelVersion ?? null,
    engine: future?.engine ?? 'unavailable',
    generatedAt: future?.generatedAt ?? null,
    available: slots.length > 0,
    slots,
    missingDates,
    warnings: future?.warnings ?? [],
    updatedAt: future?.updatedAt ?? today?.updatedAt ?? new Date().toISOString(),
    stale:
      results.some((row) => row.status === 'rejected') ||
      Boolean(today?.stale) ||
      Boolean(future?.stale),
  };
  const ranked = await bestForecastWindows(input.hours, input.kwh, userId, data, settings, {
    start,
    end,
  });
  return electricityPlanSchema.parse({
    from: new Date(cutoff).toISOString(),
    to: end.toUTC().toISO(),
    hours: input.hours,
    kwh: input.kwh ?? null,
    days: input.days,
    package: await energyPackageDisplay(settings, now.toJSDate()),
    best: ranked.windows[0] ?? null,
    ...ranked,
    missingDates,
    reason: ranked.available ? null : 'WINDOW_UNAVAILABLE',
  });
}
