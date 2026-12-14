import { DateTime } from 'luxon';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { logger } from '../../logger.js';
import { easterSunday, holidaysForYear } from '../calendar.js';
import { storeObservations, type ObservationInput } from './observations.js';
import {
  initializeForecastSources,
  forecastSourceConfigured,
  recordForecastSource,
  type ForecastSourceId,
} from './sources.js';
import {
  collectPrices,
  collectSystem,
  collectCapacity,
  collectWeather,
  collectWeatherRun,
  collectEntsoe,
  collectFingrid,
} from './collectors.js';
export const collectionKinds = [
  'prices',
  'system',
  'capacity',
  'weather',
  'weather-runs',
  'calendar',
  'entsoe',
  'fingrid',
] as const;
export type CollectionKind = (typeof collectionKinds)[number];
export function finnishHolidays(year: number) {
  const dates = new Set(
      ['01-01', '01-06', '05-01', '12-06', '12-24', '12-25', '12-26'].map(
        (day) => `${year}-${day}`,
      ),
    ),
    easter = easterSunday(year);
  for (const days of [-2, 0, 1, 39, 49]) dates.add(easter.plus({ days }).toISODate()!);
  const firstSaturday = (month: number, day: number) => {
    let value = DateTime.fromObject({ year, month, day });
    while (value.weekday !== 6) value = value.plus({ days: 1 });
    return value;
  };
  const midsummer = firstSaturday(6, 20);
  dates.add(midsummer.toISODate()!);
  dates.add(midsummer.minus({ days: 1 }).toISODate()!);
  dates.add(firstSaturday(10, 31).toISODate()!);
  return dates;
}
export async function collectCalendar(from: Date, to: Date) {
  const rows: ObservationInput[] = [];
  for (const area of ['EE', 'FI']) {
    const byYear = new Map<number, Set<string>>();
    let time = DateTime.fromJSDate(from, { zone: 'Europe/Tallinn' }).startOf('hour');
    while (+time < +to) {
      if (!byYear.has(time.year))
        byYear.set(
          time.year,
          area === 'EE'
            ? new Set(holidaysForYear(time.year).map((row) => row.date))
            : finnishHolidays(time.year),
        );
      const holidays = byYear.get(time.year)!;
      if (+time >= +from)
        rows.push({
          provider: 'calendar',
          kind: 'calendar',
          area,
          validAt: time.toJSDate(),
          to: time.plus({ hours: 1 }).toJSDate(),
          availableAt: new Date('2000-01-01T00:00:00Z'),
          provenance: 'calendar',
          values: {
            hour: time.hour,
            weekday: time.weekday,
            holiday: holidays.has(time.toISODate()!),
            dst: time.isInDST,
            utcOffsetMinutes: time.offset,
          },
        });
      time = time.plus({ hours: 1 });
    }
  }
  return storeObservations(rows);
}
export function collectionChunks(from: Date, to: Date, days = 28) {
  const result: { from: Date; to: Date }[] = [];
  for (let at = +from; at < +to; at += days * 86400000)
    result.push({ from: new Date(at), to: new Date(Math.min(+to, at + days * 86400000)) });
  return result;
}
const collectors = {
  prices: collectPrices,
  system: collectSystem,
  capacity: collectCapacity,
  weather: collectWeather,
  calendar: collectCalendar,
  entsoe: collectEntsoe,
  fingrid: collectFingrid,
};
export async function collectForecastData(
  options: { from?: Date; to?: Date; kinds?: CollectionKind[]; force?: boolean } = {},
) {
  await (await import('../flags/index.js')).assertFeatureRule('integration.forecast', {});
  await initializeForecastSources();
  const from = options.from ?? new Date(config.FORECAST_BACKFILL_START + 'T00:00:00Z'),
    to = options.to ?? DateTime.utc().startOf('day').toJSDate();
  if (
    !Number.isFinite(+from) ||
    !Number.isFinite(+to) ||
    +to <= +from ||
    +from < Date.parse('2015-01-01T00:00:00Z')
  )
    throw new Error('Invalid bounded backfill range');
  const run = await databaseWrite(() =>
      db.forecastRun.create({
        data: {
          kind: 'collection',
          details: {
            from: from.toISOString(),
            to: to.toISOString(),
            kinds: options.kinds ?? collectionKinds,
          },
        },
      }),
    ),
    failures: string[] = [];
  let written = 0,
    skipped = 0;
  try {
    for (const kind of options.kinds ?? collectionKinds) {
      if (
        (kind === 'entsoe' || kind === 'fingrid') &&
        !(await (await import('../flags/index.js')).evaluateFeature('integration.' + kind, {}))
          .decision.enabled
      ) {
        await recordForecastSource(kind, false, 'FEATURE_DISABLED');
        skipped++;
        continue;
      }
      if ((kind === 'entsoe' || kind === 'fingrid') && !forecastSourceConfigured(kind)) {
        skipped++;
        continue;
      }
      const start =
        kind === 'weather-runs'
          ? new Date(Math.max(+from, Date.parse('2026-04-03T00:00:00Z')))
          : from;
      const end = kind === 'calendar' ? new Date(+to + 9 * 86400000) : to;
      for (const range of collectionChunks(
        start,
        end,
        kind === 'weather-runs' ? 1 : kind === 'fingrid' ? 7 : 28,
      )) {
        const id = `${kind}:${range.from.toISOString()}:${range.to.toISOString()}:v1`;
        if (!options.force && (await db.forecastCheckpoint.findUnique({ where: { id } }))) {
          skipped++;
          continue;
        }
        try {
          const count =
            kind === 'weather-runs'
              ? await collectWeatherRun(range.from)
              : await collectors[kind](range.from, range.to);
          if (!count) throw new Error('EMPTY_COLLECTION');
          await databaseWrite(() =>
            db.forecastCheckpoint.upsert({
              where: { id },
              create: { id, kind, ...range, rows: count },
              update: { completedAt: new Date(), rows: count },
            }),
          );
          written += count;
          logger.info(
            { kind, from: range.from.toISOString(), rows: count },
            'Forecast collection checkpoint',
          );
        } catch (error) {
          const provider: Partial<Record<CollectionKind, ForecastSourceId>> = {
            prices: 'elering-prices',
            system: 'elering-system',
            capacity: 'elering-capacity',
            weather: 'weather-archive',
            'weather-runs': 'weather-runs',
            entsoe: 'entsoe',
            fingrid: 'fingrid',
          };
          if (provider[kind])
            await recordForecastSource(provider[kind], false, 'COLLECTION_OR_VALIDATION_FAILED');
          failures.push(kind + ':' + range.from.toISOString().slice(0, 10));
          logger.warn(
            { kind, from: range.from.toISOString() },
            'Forecast collection chunk failed; previous data retained',
          );
          // A denied/cooling provider must not receive the rest of a multi-year retry storm.
          if (error instanceof Error && /HTTP_4|CIRCUIT|SOURCE_NOT_CONFIGURED/.test(error.message))
            break;
        }
        if (kind.startsWith('weather'))
          await delay(
            Math.max(config.FORECAST_WEATHER_INTERVAL_MS, kind === 'weather-runs' ? 15000 : 2500),
          );
        else await delay(250);
      }
    }
    await databaseWrite(() =>
      db.forecastRun.update({
        where: { id: run.id },
        data: {
          status: failures.length ? 'partial' : 'success',
          finishedAt: new Date(),
          error: failures.length ? 'INCOMPLETE_CHUNKS' : null,
          details: { written, skipped, failed: failures },
        },
      }),
    );
    return { id: run.id, written, skipped, failures };
  } catch (error) {
    await databaseWrite(() =>
      db.forecastRun.update({
        where: { id: run.id },
        data: { status: 'failed', finishedAt: new Date(), error: 'COLLECTION_FAILED' },
      }),
    );
    throw error;
  }
}
