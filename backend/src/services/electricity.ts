import { z } from 'zod';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { fetchJson } from '../lib/http.js';
import { dayRange, calendarNow, calendarZone, ZONE } from '../lib/time.js';
import { cached } from './cache.js';
import { hourlyAverages } from './electricity-pricing.js';
import { publishStream } from './stream.js';
import { databaseWrite } from '../db/write.js';
import { energySettings, priceFinal, finalWindow } from './energy.js';
import { invalidateElectricityPlans } from './electricity-plans.js';
import type { EnergySettings } from '../api/energy-types.js';
import { assertPlausiblePrices } from './quality/policy.js';
import { observeSource } from './quality/observe.js';

export type PriceSlot = { from: string; to: string; price: number };
export function cheapestWindow(prices: readonly PriceSlot[], hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return null;
  const target = hours * 3600_000;
  let left = 0,
    duration = 0,
    weighted = 0;
  let best: { hours: number; from: string; to: string; avgPrice: number } | null = null;
  for (let right = 0; right < prices.length; right++) {
    const slot = prices[right]!;
    const length = Date.parse(slot.to) - Date.parse(slot.from);
    if (![900_000, 3600_000].includes(length) || !Number.isFinite(slot.price)) {
      left = right + 1;
      duration = 0;
      weighted = 0;
      continue;
    }
    if (right > 0 && Date.parse(prices[right - 1]!.to) !== Date.parse(slot.from)) {
      left = right;
      duration = 0;
      weighted = 0;
    }
    duration += length;
    weighted += length * slot.price;
    while (duration > target && left <= right) {
      const first = prices[left++]!;
      const firstLength = Date.parse(first.to) - Date.parse(first.from);
      duration -= firstLength;
      weighted -= firstLength * first.price;
    }
    if (duration === target && (!best || weighted / duration < best.avgPrice - 1e-10))
      best = { hours, from: prices[left]!.from, to: slot.to, avgPrice: weighted / duration };
  }
  return best;
}
const upstream = z.object({
  success: z.literal(true),
  data: z.object({ ee: z.array(z.object({ timestamp: z.number().int(), price: z.number() })) }),
});
const stamp = z.object({ resolutionMinutes: z.union([z.literal(15), z.literal(60)]) });
export async function getElectricity(
  day: 'today' | 'tomorrow',
  userId?: string,
  guest?: EnergySettings,
) {
  const { start, end } = dayRange(day);
  await (await import('./flags/index.js')).assertUserFeature('data.electricity', userId);
  const key = `electricity:${start.toISOString()}${calendarZone() === ZONE ? '' : ':' + end.toISOString()}`;
  const refresh = await cached(
    key,
    day === 'tomorrow' ? 10 * 60_000 : 60 * 60_000,
    stamp.parse,
    async () => {
      const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
      const response = await observeSource(
        'electricity',
        async () => {
          const parsed = upstream.parse(
            await fetchJson(`https://dashboard.elering.ee/api/nps/price?${params}`),
          );
          assertPlausiblePrices(parsed.data.ee.map((slot) => slot.price));
          return parsed;
        },
        (value) => ({ itemCount: value.data.ee.length }),
      );
      const slots = [
        ...new Map(response.data.ee.map((slot) => [slot.timestamp, slot])).values(),
      ].sort((a, b) => a.timestamp - b.timestamp);
      const differences = slots
        .slice(1)
        .map((slot, i) => slot.timestamp - slots[i]!.timestamp)
        .filter((gap) => gap === 900 || gap === 3600);
      const step = differences.includes(900)
        ? 900
        : differences.includes(3600)
          ? 3600
          : slots.length && slots[0]!.timestamp >= Date.parse('2025-10-01') / 1000
            ? 900
            : 3600;
      const rows = slots.filter(
        (slot) => slot.timestamp * 1000 >= start.getTime() && slot.timestamp * 1000 < end.getTime(),
      );
      if (rows.length === 0 && day === 'today')
        throw new Error('Elering returned no prices for today');
      const previous = await db.electricityPrice.findMany({
        where: { area: 'ee', from: { gte: start, lt: end } },
        orderBy: { from: 'asc' },
      });
      const changed =
        previous.length !== rows.length ||
        previous.some(
          (row, index) =>
            row.from.getTime() !== rows[index]!.timestamp * 1000 ||
            row.priceEurMwh !== rows[index]!.price,
        );
      const fetchedAt = new Date();
      await databaseWrite(() =>
        db.$transaction(
          rows.map((slot) => {
            const from = new Date(slot.timestamp * 1000),
              to = new Date((slot.timestamp + step) * 1000);
            return db.electricityPrice.upsert({
              where: { area_from: { area: 'ee', from } },
              create: { area: 'ee', from, to, priceEurMwh: slot.price, fetchedAt },
              update: { to, priceEurMwh: slot.price, fetchedAt },
            });
          }),
        ),
      );
      if (changed && rows.length) await invalidateElectricityPlans();
      if (changed && rows.length)
        await publishStream('electricity.published', {
          area: 'ee',
          date: DateTime.fromJSDate(start, { zone: 'Europe/Tallinn' }).toISODate(),
          resolutionMinutes: step === 900 ? 15 : 60,
          slotCount: rows.length,
          updatedAt: new Date().toISOString(),
          stale: false,
        });
      return { resolutionMinutes: step === 900 ? (15 as const) : (60 as const) };
    },
  ).catch(async (error: unknown) => {
    // A missing JSON cache entry must not hide already stored official delivery slots.
    const stored = await db.electricityPrice.findMany({
      where: { area: 'ee', from: { gte: start, lt: end } },
      orderBy: { from: 'asc' },
    });
    if (!stored.length) throw error;
    const resolutionMinutes = stored.some((row) => +row.to - +row.from === 900000)
      ? (15 as const)
      : (60 as const);
    const lastFetch = stored
      .flatMap((row) => (row.fetchedAt ? [row.fetchedAt] : []))
      .sort((a, b) => +b - +a)[0];
    return {
      data: { resolutionMinutes },
      updatedAt: (lastFetch ?? stored[0]!.from).toISOString(),
      stale: true,
    };
  });
  const rows = await db.electricityPrice.findMany({
    where: { area: 'ee', from: { gte: start, lt: end } },
    orderBy: { from: 'asc' },
  });
  const prices = rows.map((row) => ({
    from: row.from.toISOString(),
    to: row.to.toISOString(),
    price: row.priceEurMwh,
  }));
  const settings = await energySettings(userId, guest),
    final = await priceFinal(prices, settings, start);
  const now = +calendarNow();
  const current =
    final.prices.find((slot) => Date.parse(slot.from) <= now && Date.parse(slot.to) > now) ?? null;
  const cheapest = finalWindow(final.prices, 3);
  const hourly = hourlyAverages(prices).map((h) => {
    const rows = final.prices.filter((p) => p.from >= h.from && p.to <= h.to);
    const first = rows[0]!;
    const avg = (key: keyof typeof first.breakdown) =>
      rows.reduce((s, p) => s + p.breakdown[key] * (Date.parse(p.to) - Date.parse(p.from)), 0) /
      3600000;
    return {
      ...first,
      ...h,
      priceCentsKwhWithVat:
        rows.reduce(
          (s, p) => s + p.priceCentsKwhWithVat * (Date.parse(p.to) - Date.parse(p.from)),
          0,
        ) / 3600000,
      spotCentsKwh: h.price / 10,
      breakdown: Object.fromEntries(
        Object.keys(first.breakdown).map((k) => [k, avg(k as keyof typeof first.breakdown)]),
      ),
      finalCentsKwh:
        rows.reduce((s, p) => s + p.finalCentsKwh * (Date.parse(p.to) - Date.parse(p.from)), 0) /
        3600000,
    };
  });
  return {
    area: 'ee' as const,
    unit: 'EUR/MWh' as const,
    resolutionMinutes: refresh.data.resolutionMinutes,
    vatRate: final.vatRate,
    energySettings: settings,
    monthlyFixedCosts: final.monthlyFixedCosts,
    current,
    prices: final.prices,
    hourlyAverage: hourly,
    cheapestWindow: cheapest,
    available: prices.length > 0,
    updatedAt: refresh.updatedAt,
    stale: refresh.stale,
  };
}
