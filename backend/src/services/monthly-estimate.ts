import { DateTime } from 'luxon';
import { getPreferences } from './preferences.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { energySettings, priceFinal } from './energy.js';
import type { EnergySettings } from '../api/energy-types.js';
export async function monthlyEstimate(month: string, userId?: string, guest?: EnergySettings) {
  const settings = await energySettings(userId, guest);
  const language = (await getPreferences(userId)).language;
  if (settings.monthlyConsumptionKwh === null)
    throw new AppError(
      400,
      'CONSUMPTION_REQUIRED',
      'Configure monthly consumption in energy settings.',
    );
  const start = DateTime.fromISO(month + '-01', { zone: 'Europe/Tallinn' }),
    end = start.plus({ months: 1 }),
    history = await db.electricityPrice.findMany({
      where: { area: 'ee', from: { gte: new Date(Date.now() - 30 * 86400000), lte: new Date() } },
      orderBy: { from: 'asc' },
    });
  if (!history.length)
    throw new AppError(
      503,
      'PRICE_HISTORY_UNAVAILABLE',
      'No real spot observations are available for this estimate.',
    );
  const duration = history.reduce((s, p) => s + (+p.to - +p.from), 0),
    avgSpot = history.reduce((s, p) => s + p.priceEurMwh * (+p.to - +p.from), 0) / duration,
    known = new Map(history.map((p) => [+p.from, p.priceEurMwh])),
    slots = [];
  for (let at = +start; at < +end; at += 900000)
    slots.push({
      from: new Date(at).toISOString(),
      to: new Date(at + 900000).toISOString(),
      price: known.get(at) ?? avgSpot,
    });
  const final = await priceFinal(slots, settings, start.toJSDate()),
    breakdownEur = {
      energy: 0,
      sellerMargin: 0,
      network: 0,
      renewable: 0,
      supplySecurity: 0,
      balancing: 0,
      excise: 0,
      vat: 0,
    };
  for (const p of final.prices)
    for (const k of Object.keys(breakdownEur) as (keyof typeof breakdownEur)[])
      breakdownEur[k] += (p.breakdown[k] * settings.monthlyConsumptionKwh) / slots.length / 100;
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  for (const k of Object.keys(breakdownEur) as (keyof typeof breakdownEur)[])
    breakdownEur[k] = round(breakdownEur[k]);
  const networkFixedExVatEur = round(final.monthlyFixedCosts.networkExVatEur),
    networkFixedVatEur = round(final.monthlyFixedCosts.vatEur);
  return {
    month,
    consumptionKwh: settings.monthlyConsumptionKwh,
    estimated: true as const,
    assumptions: [
      language === 'et'
        ? 'Ühtlane tarbimine tegeliku Europe/Tallinn kalendri järgi, sh kellakeeramine.'
        : 'Uniform consumption over actual Europe/Tallinn calendar durations, including DST.',
      language === 'et'
        ? 'Puuduvate börsiperioodide jaoks kasutatakse kestusega kaalutud 30 päeva keskmist; see ei ole prognoos.'
        : 'Unobserved exchange slots use the duration-weighted observed 30-day spot reference; this is not a forecast.',
      language === 'et'
        ? 'Ei hõlma müüja kuutasu, operaatori miinimumarvet, ärikliendi erandeid ega päikeseenergia tasaarvestust.'
        : 'Excludes seller subscriptions, operator minimum-invoice adjustments, business exemptions and solar netting.',
    ],
    spotReference: {
      from: history[0]!.from.toISOString(),
      to: history.at(-1)!.to.toISOString(),
      avgSpotCentsKwh: avgSpot / 10,
      observedSlots: history.length,
    },
    breakdownEur,
    networkFixedExVatEur,
    networkFixedVatEur,
    totalEur: round(
      Object.values(breakdownEur).reduce((a, b) => a + b, 0) +
        networkFixedExVatEur +
        networkFixedVatEur,
    ),
    updatedAt: new Date().toISOString(),
    stale: Date.now() - +history.at(-1)!.to > 86400000,
  };
}
