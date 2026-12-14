import { z } from 'zod';
import { DateTime, FixedOffsetZone } from 'luxon';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import {
  componentSchema,
  networkSchema,
  energySettingsSchema,
  defaultEnergy,
  type EnergySettings,
} from '../api/energy-types.js';
import { holidaysForYear } from './calendar.js';
import { cheapestWindow, type PriceSlot } from './electricity.js';
import { windowUnits } from './electricity-pricing.js';
import { databaseWrite } from '../db/write.js';
export async function energySettings(userId?: string, guest?: EnergySettings) {
  const row = userId
    ? await db.preferences.findUnique({ where: { userId }, select: { energy: true } })
    : null;
  return energySettingsSchema.parse(row?.energy ?? guest ?? defaultEnergy);
}
const validAt = (at: Date) => ({
  validFrom: { lte: at },
  OR: [{ validTo: null }, { validTo: { gt: at } }],
});
export async function tariffCatalog(at = new Date()) {
  const [cs, ns] = await Promise.all([
    db.tariffComponent.findMany({ where: validAt(at), orderBy: { code: 'asc' } }),
    db.networkTariff.findMany({
      where: validAt(at),
      orderBy: [{ operator: 'asc' }, { package: 'asc' }],
    }),
  ]);
  return {
    components: cs.map((r) =>
      componentSchema.parse({
        id: r.id,
        code: r.code,
        name_et: r.nameEt,
        name_en: r.nameEn,
        unit: r.unit,
        valueExVat: r.valueExVat,
        validFrom: r.validFrom.toISOString(),
        validTo: r.validTo?.toISOString() ?? null,
        sourceUrl: r.sourceUrl,
      }),
    ),
    networks: ns.map(({ verifiedAt: _, ...r }) =>
      networkSchema.parse({
        ...r,
        validFrom: r.validFrom.toISOString(),
        validTo: r.validTo?.toISOString() ?? null,
      }),
    ),
    updatedAt: new Date(
      Math.max(0, ...cs.map((r) => +r.verifiedAt), ...ns.map((r) => +r.verifiedAt)),
    ).toISOString(),
    stale: false as const,
  };
}
export type Network = z.infer<typeof networkSchema>;
const holidayDates = new Map<number, Set<string>>();
function isHoliday(date: DateTime) {
  let dates = holidayDates.get(date.year);
  if (!dates) {
    dates = new Set(holidaysForYear(date.year).map((row) => row.date));
    if (holidayDates.size >= 4) holidayDates.delete(holidayDates.keys().next().value!);
    holidayDates.set(date.year, dates);
  }
  return dates.has(date.toISODate()!);
}
export function networkBand(at: string, tariff: Network) {
  const local = DateTime.fromISO(at, { zone: tariff.rules.timezone }),
    holiday = isHoliday(local);
  const matches = (rules: Network['rules']['day']) =>
    rules.some((r) => {
      const dt = r.clock === 'standard' ? local.setZone(FixedOffsetZone.instance(120)) : local,
        minute = dt.hour * 60 + dt.minute,
        toMinute = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3)),
        from = toMinute(r.from),
        to = toMinute(r.to);
      const day = holiday && r.holidays && r.weekdays.includes(6) ? 6 : dt.weekday;
      return (
        (!r.months.length || r.months.includes(dt.month)) &&
        (!r.weekdays.length || r.weekdays.includes(day)) &&
        (!holiday || r.holidays) &&
        (from <= to ? minute >= from && minute < to : minute >= from || minute < to)
      );
    });
  const day = matches(tariff.rules.day);
  const band =
    tariff.weekendPeakRate !== null && matches(tariff.rules.weekendPeak)
      ? 'weekend-peak'
      : tariff.peakRate !== null && matches(tariff.rules.peak)
        ? 'peak'
        : day
          ? 'day'
          : 'night';
  return {
    networkPeriod: band === 'night' ? ('night' as const) : ('day' as const),
    networkBand: band,
    rate:
      band === 'peak'
        ? tariff.peakRate!
        : band === 'weekend-peak'
          ? tariff.weekendPeakRate!
          : day
            ? tariff.dayRate
            : tariff.nightRate,
  };
}
export function monthlyNetwork(tariff: Network, settings: EnergySettings) {
  const band = tariff.monthlyFee.find(
    (r) =>
      r.phaseCount === settings.phaseCount &&
      settings.fuseAmps >= r.fromAmps &&
      settings.fuseAmps <= r.toAmps,
  );
  if (!band)
    throw new AppError(
      400,
      'INVALID_NETWORK_FUSE',
      'Unsupported network package/fuse combination.',
    );
  return band.fixedEur + band.perAmpEur * settings.fuseAmps;
}
export async function validateEnergy(
  settings: EnergySettings,
  at = new Date(),
  allowIncomplete = false,
) {
  if (!allowIncomplete && settings.contract === 'fixed' && settings.fixedPriceCentsKwh === null)
    throw new AppError(400, 'FIXED_PRICE_REQUIRED', 'Fixed contracts require a price.');
  const catalog = await tariffCatalog(at),
    network = catalog.networks.find(
      (n) => n.operator === settings.operator && n.package === settings.package,
    );
  if (!network)
    throw new AppError(400, 'INVALID_NETWORK_PACKAGE', 'Select an active network package.');
  monthlyNetwork(network, settings);
  return settings;
}
export async function updateEnergy(userId: string, patch: Partial<EnergySettings>) {
  const data = await validateEnergy(
    energySettingsSchema.parse({ ...(await energySettings(userId)), ...patch }),
  );
  await databaseWrite(() =>
    db.preferences.update({
      where: { userId },
      data: { energy: data, revision: { increment: 1 } },
    }),
  );
  return data;
}
export function calculateFinal(
  slot: PriceSlot,
  settings: EnergySettings,
  network: Network,
  components: z.infer<typeof componentSchema>[],
) {
  const value = (code: string) => {
    const row = components.find(
      (c) => c.code === code && c.validFrom <= slot.from && (!c.validTo || slot.from < c.validTo),
    );
    if (!row) {
      logger.warn({ code, slot: slot.from }, 'No valid tariff for electricity slot');
      throw new AppError(
        503,
        'TARIFF_UNAVAILABLE',
        'A verified tariff is unavailable for the selected timestamp.',
      );
    }
    return row.valueExVat;
  };
  const vatRate = value('vat') / 100,
    band = networkBand(slot.from, network),
    spot = slot.price / 10;
  const ex = {
    energy: settings.contract === 'fixed' ? settings.fixedPriceCentsKwh! : spot,
    sellerMargin: settings.sellerMarginCentsKwh,
    network: band.rate,
    renewable: value('renewable'),
    supplySecurity: value('supplySecurity'),
    balancing: value('balancing'),
    excise: value('excise'),
  };
  const total = Object.values(ex).reduce((a, b) => a + b, 0),
    breakdown = { ...ex, vat: total * vatRate };
  return {
    ...slot,
    priceEurMwh: slot.price,
    priceCentsKwh: spot,
    priceCentsKwhWithVat: spot * (1 + vatRate),
    spotCentsKwh: spot,
    breakdown,
    finalCentsKwh: total * (1 + vatRate),
    networkPeriod: band.networkPeriod,
    networkBand: band.networkBand,
  };
}
export type FinalSlot = ReturnType<typeof calculateFinal>;
export function finalWindow(prices: FinalSlot[], hours: number) {
  const best = cheapestWindow(
    prices.map((p) => ({ ...p, price: p.finalCentsKwh })),
    hours,
  );
  if (!best) return null;
  const rows = prices.filter((p) => p.from >= best.from && p.to <= best.to),
    duration = Date.parse(best.to) - Date.parse(best.from),
    avg = (fn: (s: FinalSlot) => number) =>
      rows.reduce((sum, p) => sum + fn(p) * (Date.parse(p.to) - Date.parse(p.from)), 0) / duration,
    avgPrice = avg((p) => p.price);
  const avgBreakdown = Object.fromEntries(
    Object.keys(rows[0]!.breakdown).map((key) => [
      key,
      avg((p) => p.breakdown[key as keyof FinalSlot['breakdown']]),
    ]),
  ) as FinalSlot['breakdown'];
  return {
    ...best,
    avgPrice,
    ...windowUnits(avgPrice),
    avgPriceCentsKwhWithVat: avg((p) => p.priceCentsKwhWithVat),
    avgFinalCentsKwh: best.avgPrice,
    avgBreakdown,
  };
}
export async function priceFinal(slots: PriceSlot[], settings: EnergySettings, dayStart: Date) {
  if (settings.contract === 'fixed' && settings.fixedPriceCentsKwh === null)
    throw new AppError(
      503,
      'ENERGY_SETTINGS_INCOMPLETE',
      'Enter the fixed contract price to calculate final electricity prices.',
    );
  const end = slots.length ? new Date(slots.at(-1)!.to) : new Date(+dayStart + 86400000),
    [components, networks] = await Promise.all([
      db.tariffComponent.findMany({
        where: { validFrom: { lt: end }, OR: [{ validTo: null }, { validTo: { gt: dayStart } }] },
      }),
      db.networkTariff.findMany({
        where: {
          operator: settings.operator,
          package: settings.package,
          validFrom: { lt: end },
          OR: [{ validTo: null }, { validTo: { gt: dayStart } }],
        },
      }),
    ]);
  const cs = components.map((r) =>
    componentSchema.parse({
      id: r.id,
      code: r.code,
      name_et: r.nameEt,
      name_en: r.nameEn,
      unit: r.unit,
      valueExVat: r.valueExVat,
      validFrom: r.validFrom.toISOString(),
      validTo: r.validTo?.toISOString() ?? null,
      sourceUrl: r.sourceUrl,
    }),
  );
  const ns = networks.map(({ verifiedAt: _, ...r }) =>
    networkSchema.parse({
      ...r,
      validFrom: r.validFrom.toISOString(),
      validTo: r.validTo?.toISOString() ?? null,
    }),
  );
  const pick = (at: string) => {
    const n = ns.find((n) => n.validFrom <= at && (!n.validTo || n.validTo > at));
    if (!n) {
      logger.warn(
        { operator: settings.operator, package: settings.package, at },
        'Network tariff unavailable',
      );
      throw new AppError(503, 'TARIFF_UNAVAILABLE', 'No verified network tariff applies.');
    }
    return n;
  };
  const prices = slots.map((s) => calculateFinal(s, settings, pick(s.from), cs)),
    networkExVatEur = monthlyNetwork(pick(dayStart.toISOString()), settings),
    vat = cs.find(
      (c) =>
        c.code === 'vat' &&
        c.validFrom <= dayStart.toISOString() &&
        (!c.validTo || c.validTo > dayStart.toISOString()),
    );
  if (!vat) throw new AppError(503, 'TARIFF_UNAVAILABLE', 'No VAT rate applies.');
  const vatRate = vat.valueExVat / 100;
  return {
    prices,
    vatRate,
    monthlyFixedCosts: {
      networkExVatEur,
      vatEur: networkExVatEur * vatRate,
      totalEur: networkExVatEur * (1 + vatRate),
    },
  };
}
