import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { getElectricity, type PriceSlot } from './electricity.js';
import { priceUnits } from './electricity-pricing.js';
import { ZONE, localDate, calendarNow } from '../lib/time.js';
import { deliverNotification } from './delivery.js';
import { Prisma } from '@prisma/client';
import { getPreferences } from './preferences.js';

export function costWindow(
  prices: readonly PriceSlot[],
  from: number,
  durationMinutes: number,
  kwh: number,
) {
  const end = from + durationMinutes * 60_000;
  let cursor = from,
    weighted = 0;
  for (const slot of prices) {
    const start = Math.max(from, Date.parse(slot.from)),
      to = Math.min(end, Date.parse(slot.to));
    if (to <= start) continue;
    if (start !== cursor) return null;
    weighted += (to - start) * slot.price;
    cursor = to;
    if (cursor === end) break;
  }
  if (cursor !== end) return null;
  const avgPriceEurMwh = weighted / (end - from),
    units = priceUnits(avgPriceEurMwh);
  return {
    from: new Date(from).toISOString(),
    to: new Date(end).toISOString(),
    avgPriceEurMwh,
    avgPriceCentsKwhWithVat: units.priceCentsKwhWithVat,
    costEur: (kwh * avgPriceEurMwh) / 1000,
    costEurWithVat: (kwh * units.priceCentsKwhWithVat) / 100,
  };
}
export async function applianceCosts(
  kwh: number,
  durationMinutes: number,
  day: 'today' | 'tomorrow',
) {
  const data = await getElectricity(day),
    duration = durationMinutes * 60_000;
  const starts = [
    ...new Set(
      data.prices.flatMap((slot) => [Date.parse(slot.from), Date.parse(slot.to) - duration]),
    ),
  ].sort((a, b) => a - b);
  const windows = starts
    .map((start) => costWindow(data.prices, start, durationMinutes, kwh))
    .filter((window): window is NonNullable<typeof window> => window !== null);
  const sorted = [...windows].sort(
    (a, b) => a.avgPriceEurMwh - b.avgPriceEurMwh || a.from.localeCompare(b.from),
  );
  const now =
    day === 'today'
      ? costWindow(data.prices, Math.ceil(Date.now() / 900_000) * 900_000, durationMinutes, kwh)
      : null;
  return {
    kwh,
    durationMinutes,
    vatRate: config.ELECTRICITY_VAT_RATE,
    now,
    cheapest: sorted[0] ?? null,
    mostExpensive: sorted.at(-1) ?? null,
    updatedAt: data.updatedAt,
    stale: data.stale,
  };
}
export function summarizePrices(
  rows: { from: Date; to: Date; priceEurMwh: number }[],
  start: Date,
  end: Date,
) {
  if (!rows.length) return null;
  let duration = 0,
    weighted = 0;
  for (const row of rows) {
    const milliseconds = Math.max(
      0,
      Math.min(end.getTime(), row.to.getTime()) - Math.max(start.getTime(), row.from.getTime()),
    );
    duration += milliseconds;
    weighted += milliseconds * row.priceEurMwh;
  }
  if (!duration) return null;
  const avgPriceEurMwh = weighted / duration;
  return {
    avgPriceEurMwh,
    minPriceEurMwh: Math.min(...rows.map((row) => row.priceEurMwh)),
    maxPriceEurMwh: Math.max(...rows.map((row) => row.priceEurMwh)),
    avgPriceCentsKwhWithVat: priceUnits(avgPriceEurMwh).priceCentsKwhWithVat,
    slotCount: rows.length,
    coveragePct: Math.min(100, (duration / (end.getTime() - start.getTime())) * 100),
  };
}
export async function electricityStats(period: 'day' | 'week' | 'month') {
  let stale = false;
  try {
    stale = (await getElectricity('today')).stale;
  } catch {
    stale = true;
  }
  const end = calendarNow(),
    start = end.startOf(period);
  const summary = async (from: Date, to: Date) =>
    summarizePrices(
      await db.electricityPrice.findMany({
        where: { area: 'ee', from: { lt: to }, to: { gt: from } },
        orderBy: { from: 'asc' },
      }),
      from,
      to,
    );
  const current = await summary(start.toJSDate(), end.toJSDate()),
    previousYear = await summary(
      start.minus({ years: 1 }).toJSDate(),
      end.minus({ years: 1 }).toJSDate(),
    );
  return {
    period,
    from: start.toISO(),
    to: end.toISO(),
    current,
    previousYear,
    changePct:
      current && previousYear && previousYear.avgPriceEurMwh !== 0
        ? ((current.avgPriceEurMwh - previousYear.avgPriceEurMwh) /
            Math.abs(previousYear.avgPriceEurMwh)) *
          100
        : null,
    updatedAt: new Date().toISOString(),
    stale,
  };
}
export async function checkPriceAlerts() {
  const data = await getElectricity('tomorrow');
  if (!data.available || data.stale) return;
  const alerts = await db.priceAlert.findMany({ where: { enabled: true } });
  for (const alert of alerts) {
    const language = (await getPreferences(alert.userId)).language;
    const personal = await getElectricity('tomorrow', alert.userId);
    const cheapest = personal.prices
      .filter((slot) => slot.finalCentsKwh <= alert.thresholdCentsKwhWithVat)
      .sort((a, b) => a.finalCentsKwh - b.finalCentsKwh)[0];
    if (!cheapest) continue;
    const deliveryDate = DateTime.fromISO(cheapest.from).setZone(ZONE).toISODate() ?? localDate();
    const exists = await db.notification.findUnique({
      where: { alertId_deliveryDate: { alertId: alert.id, deliveryDate } },
    });
    if (exists) continue;
    try {
      const notification = await db.notification.create({
        data: {
          userId: alert.userId,
          alertId: alert.id,
          deliveryDate,
          title: language === 'en' ? 'Low electricity price' : 'Soodne elektrihind',
          body: `${DateTime.fromISO(cheapest.from).setZone(ZONE).toFormat('dd.MM HH:mm')}: ${cheapest.finalCentsKwh.toFixed(2)} ${language === 'en' ? 'EUR cents/kWh (final price, VAT included)' : 's/kWh (lõpphind, käibemaksuga)'}`,
        },
      });
      await deliverNotification(notification);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'))
        throw error;
    }
  }
}
