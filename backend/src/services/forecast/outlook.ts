import { DateTime } from 'luxon';
import { getElectricityForecast, forecastRange } from './read.js';
import { completeRange, forecastBasis, lowestConfidence } from './merge.js';
import {
  forecastSummarySchema,
  type ForecastData,
  type ForecastWindow,
  type ForecastSummary,
} from '../../api/forecast-types.js';
import { cheapestWindow } from '../electricity.js';
import { priceFinal, energySettings } from '../energy.js';
import type { EnergySettings } from '../../api/energy-types.js';
export type ForecastLanguage = 'et' | 'en';
const locale = { et: 'et-EE', en: 'en-GB' };
export function dailyOutlook(
  data: ForecastData,
  language: ForecastLanguage = 'et',
): ForecastSummary {
  const days: ForecastSummary['days'] = [],
    dates = [
      ...new Set(
        data.slots.map(
          (slot) => DateTime.fromISO(slot.from, { zone: 'Europe/Tallinn' }).toISODate()!,
        ),
      ),
    ].sort();
  for (const date of dates) {
    const start = DateTime.fromISO(date, { zone: 'Europe/Tallinn' }),
      end = start.plus({ days: 1 }),
      rows = data.slots.filter(
        (slot) => Date.parse(slot.from) >= +start && Date.parse(slot.to) <= +end,
      );
    if (!completeRange(rows, start.toJSDate(), end.toJSDate())) continue;
    const duration = +end - +start,
      average = (pick: (row: (typeof rows)[number]) => number) =>
        rows.reduce(
          (sum, row) => sum + pick(row) * (Date.parse(row.to) - Date.parse(row.from)),
          0,
        ) / duration;
    days.push({
      date,
      source: forecastBasis(rows),
      avgSpotEurMwh: average((row) => row.p50),
      avgFinalCentsKwh: average((row) => row.finalCentsKwhP50),
      minFinalCentsKwh: Math.min(...rows.map((row) => row.finalCentsKwhP50)),
      maxFinalCentsKwh: Math.max(...rows.map((row) => row.finalCentsKwhP50)),
      confidence: lowestConfidence(rows),
      outlook: 'typical',
      text: '',
    });
  }
  const sorted = days.map((day) => day.avgFinalCentsKwh).sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2),
    median = sorted.length
      ? sorted.length % 2
        ? sorted[mid]!
        : (sorted[mid - 1]! + sorted[mid]!) / 2
      : 0;
  for (const day of days) {
    day.outlook =
      median > 0
        ? day.avgFinalCentsKwh <= median * 0.8
          ? 'cheap'
          : day.avgFinalCentsKwh >= median * 1.2
            ? 'expensive'
            : 'typical'
        : day.avgFinalCentsKwh <= median - 2
          ? 'cheap'
          : day.avgFinalCentsKwh >= median + 2
            ? 'expensive'
            : 'typical';
    day.text = outlookDayText(day, language);
  }
  return forecastSummarySchema.parse({
    forecastAvailable: days.some((row) => row.source !== 'official'),
    language,
    days,
    modelVersion: data.modelVersion,
    generatedAt: data.generatedAt,
    available: days.length > 0,
    warnings: data.warnings,
    updatedAt: data.updatedAt,
    stale: data.stale,
  });
}
export function outlookDayText(day: ForecastSummary['days'][number], language: ForecastLanguage) {
  const date = DateTime.fromISO(day.date, { zone: 'Europe/Tallinn' })
      .setLocale(locale[language])
      .toFormat('cccc, dd.LL'),
    price = day.avgFinalCentsKwh.toLocaleString(locale[language], { maximumFractionDigits: 1 }),
    official = day.source === 'official';
  if (language === 'et')
    return `${date}: ${official ? 'avaldatud hind' : 'prognoos'}, keskmiselt ${price} s/kWh (${({ cheap: 'soodne', typical: 'tavapärane', expensive: 'kallis' } as const)[day.outlook]}). ${official ? '' : 'Prognoos on ebakindel; tegelik hind võib erineda.'}`.trim();
  return `${date}: ${official ? 'published price' : 'forecast'}, average ${price} c/kWh (${day.outlook}). ${official ? '' : 'The forecast is uncertain; the actual price may differ.'}`.trim();
}
export async function forecastSummary(
  days = 7,
  userId?: string,
  language: ForecastLanguage = 'et',
  guest?: EnergySettings,
) {
  return dailyOutlook(await getElectricityForecast(days, userId, true, guest), language);
}
export async function bestForecastWindows(
  hours = 3,
  kwh?: number,
  userId?: string,
  data?: ForecastData,
  guest?: EnergySettings,
  range?: { start: DateTime; end: DateTime },
): Promise<{
  forecastAvailable: boolean;
  windows: ForecastWindow[];
  modelVersion: string | null;
  generatedAt: string | null;
  available: boolean;
  warnings: string[];
  updatedAt: string;
  stale: boolean;
}> {
  const forecast = data ?? (await getElectricityForecast(7, userId, true, guest)),
    { start, end } = range ?? forecastRange(7),
    windows: ForecastWindow[] = [],
    settings = await energySettings(userId, guest);
  const scenarios = forecast.slots.length
      ? await Promise.all(
          ['p10', 'p90'].map((key) =>
            priceFinal(
              forecast.slots.map((row) => ({
                from: row.from,
                to: row.to,
                price: row[key as 'p10' | 'p90'],
              })),
              settings,
              start.toJSDate(),
            ),
          ),
        )
      : [],
    low = new Map(scenarios[0]?.prices.map((row) => [row.from, row.finalCentsKwh]) ?? []),
    high = new Map(scenarios[1]?.prices.map((row) => [row.from, row.finalCentsKwh]) ?? []);
  for (let day = start; +day < +end; day = day.plus({ days: 1 })) {
    const next = day.plus({ days: 1 }),
      original = forecast.slots.filter(
        (row) => Date.parse(row.from) >= +day && Date.parse(row.to) <= +next,
      ),
      rows = original.flatMap((row) => {
        const quarters = [];
        for (let at = Date.parse(row.from); at < Date.parse(row.to); at += 900000) {
          const from = new Date(at).toISOString();
          low.set(from, low.get(row.from)!);
          high.set(from, high.get(row.from)!);
          quarters.push({ ...row, from, to: new Date(at + 900000).toISOString() });
        }
        return quarters;
      }),
      best = cheapestWindow(
        rows.map((row) => ({ from: row.from, to: row.to, price: row.finalCentsKwhP50 })),
        hours,
      );
    if (!best) continue;
    const selected = rows.filter((row) => row.from >= best.from && row.to <= best.to),
      duration = Date.parse(best.to) - Date.parse(best.from),
      cost = (values: Map<string, number>) =>
        kwh === undefined
          ? null
          : ((selected.reduce(
              (sum, row) =>
                sum +
                (values.get(row.from) ?? row.finalCentsKwhP50) *
                  (Date.parse(row.to) - Date.parse(row.from)),
              0,
            ) /
              duration) *
              kwh) /
            100;
    windows.push({
      date: day.toISODate()!,
      from: best.from,
      to: best.to,
      hours,
      kwh: kwh ?? null,
      avgFinalCentsKwhP50: best.avgPrice,
      costEurP50: kwh === undefined ? null : (best.avgPrice * kwh) / 100,
      costEurP10: cost(low),
      costEurP90: cost(high),
      source: forecastBasis(selected),
      confidence: lowestConfidence(selected),
    });
  }
  windows.sort(
    (a, b) => a.avgFinalCentsKwhP50 - b.avgFinalCentsKwhP50 || a.from.localeCompare(b.from),
  );
  return {
    windows,
    forecastAvailable: windows.some((row) => row.source !== 'official'),
    modelVersion: forecast.modelVersion,
    generatedAt: forecast.generatedAt,
    available: windows.length > 0,
    warnings: forecast.warnings,
    updatedAt: forecast.updatedAt,
    stale: forecast.stale,
  };
}
