import { z } from 'zod';
import { DateTime } from 'luxon';
import { XMLParser } from 'fast-xml-parser';
import { config } from '../../config.js';
import { forecastJson, forecastFetch, weatherPoints, numberOrNull } from './sources.js';
import { storeObservations, type ObservationInput } from './observations.js';
const HOUR = 3600000,
  ZONE = 'Europe/Tallinn';
export const pricePublication = (at: Date) =>
  DateTime.fromISO(DateTime.fromJSDate(at, { zone: ZONE }).minus({ days: 1 }).toISODate()!, {
    zone: 'UTC',
  })
    .set({ hour: 14, minute: 0, second: 0, millisecond: 0 })
    .toJSDate();
const params = (from: Date, to: Date) =>
  new URLSearchParams({ start: from.toISOString(), end: to.toISOString() });
const priced = z.object({ timestamp: z.number().int(), price: z.number().finite() });
export function observedIntervals<T extends { timestamp: number }>(
  input: T[],
  from: Date,
  to: Date,
) {
  const rows = [...new Map(input.map((row) => [row.timestamp, row])).values()].sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  return rows.flatMap((row, index) => {
    const at = row.timestamp * 1000;
    if (at < +from || at >= +to) return [];
    const next = (rows[index + 1]?.timestamp ?? NaN) * 1000,
      previous = (rows[index - 1]?.timestamp ?? NaN) * 1000;
    const end =
      Number.isFinite(next) && next > at && next - at <= HOUR
        ? next
        : at +
          (Number.isFinite(previous) && at > previous && at - previous <= HOUR
            ? at - previous
            : HOUR);
    return [{ row, validAt: new Date(at), to: new Date(Math.min(end, +to)) }];
  });
}
export function parseEleringPrices(value: unknown, from: Date, to: Date): ObservationInput[] {
  const data = z
    .object({
      success: z.literal(true),
      data: z.object({
        ee: z.array(priced),
        fi: z.array(priced),
        lv: z.array(priced),
        lt: z.array(priced),
      }),
    })
    .parse(value).data;
  return Object.entries(data).flatMap(([area, items]) => {
    const slots = [...new Map(items.map((item) => [item.timestamp, item])).values()].sort(
      (a, b) => a.timestamp - b.timestamp,
    );
    return slots
      .map((slot, index) => {
        const start = new Date(slot.timestamp * 1000),
          next = (slots[index + 1]?.timestamp ?? NaN) - slot.timestamp,
          previous = slot.timestamp - (slots[index - 1]?.timestamp ?? NaN),
          step =
            ([900, 3600].includes(next) ? next : [900, 3600].includes(previous) ? previous : NaN) *
            1000;
        if (!Number.isFinite(step)) throw new Error('UNKNOWN_PRICE_RESOLUTION');
        return {
          provider: 'elering-prices',
          kind: 'price',
          area: area.toUpperCase(),
          validAt: start,
          to: new Date(+start + step),
          availableAt: pricePublication(start),
          provenance: 'historical-final' as const,
          values: { price: slot.price },
        };
      })
      .filter((slot) => +slot.validAt >= +from && +slot.validAt < +to);
  });
}
export async function collectPrices(from: Date, to: Date) {
  const rows = parseEleringPrices(
    await forecastJson(
      'elering-prices',
      `https://dashboard.elering.ee/api/nps/price?${params(from, to)}`,
    ),
    from,
    to,
  );
  if (!rows.length) throw new Error('EMPTY_PRICE_RESPONSE');
  return storeObservations(rows);
}
const systemRow = z.object({
  timestamp: z.number(),
  production: numberOrNull,
  consumption: numberOrNull,
  system_balance: numberOrNull,
  production_renewable: numberOrNull.optional(),
  solar_energy_production: numberOrNull.optional(),
});
export function parseSystem(value: unknown, from: Date, to: Date): ObservationInput[] {
  const rows = z
      .object({ success: z.literal(true), data: z.object({ real: z.array(systemRow) }) })
      .parse(value).data.real,
    ingested = new Date();
  return observedIntervals(rows, from, to).map(({ row: r, validAt, to: slotEnd }) => ({
    provider: 'elering-system',
    kind: 'system',
    area: 'EE',
    validAt,
    to: slotEnd,
    availableAt: ingested,
    provenance: 'observed',
    values: {
      production: r.production,
      consumption: r.consumption,
      balance: r.system_balance,
      renewable: r.production_renewable ?? null,
      solar: r.solar_energy_production ?? null,
      wind: null,
      oilShale: null,
      hydro: null,
    },
  }));
}
export async function collectSystem(from: Date, to: Date) {
  return storeObservations(
    parseSystem(
      await forecastJson(
        'elering-system',
        `https://dashboard.elering.ee/api/system/with-plan?${params(from, to)}`,
      ),
      from,
      to,
    ),
  );
}
export async function collectCapacity(from: Date, to: Date) {
  const at = new Date(),
    rows: ObservationInput[] = [];
  for (const area of ['fi', 'lv']) {
    const data = z
      .object({
        success: z.literal(true),
        data: z.array(
          z.object({
            timestamp: z.number(),
            in_atc: numberOrNull,
            in_ntc: numberOrNull,
            out_atc: numberOrNull,
            out_ntc: numberOrNull,
          }),
        ),
      })
      .parse(
        await forecastJson(
          'elering-capacity',
          `https://dashboard.elering.ee/api/transmission/cross-border-capacity/${area}?${params(from, to)}`,
        ),
      );
    for (const { row: r, validAt, to: slotEnd } of observedIntervals(data.data, from, to))
      rows.push({
        provider: 'elering-capacity',
        kind: 'capacity',
        area: 'EE-' + area.toUpperCase(),
        validAt,
        to: slotEnd,
        availableAt: at,
        provenance: 'observed',
        values: {
          importNtcMw: r.in_ntc,
          exportNtcMw: r.out_ntc,
          importAtcMw: r.in_atc,
          exportAtcMw: r.out_atc,
        },
      });
  }
  const data = z
    .object({
      success: z.literal(true),
      data: z.array(
        z.object({
          timestamp: z.number(),
          finland: numberOrNull,
          latvia: numberOrNull,
          estlink_1: numberOrNull,
          estlink_2: numberOrNull,
        }),
      ),
    })
    .parse(
      await forecastJson(
        'elering-capacity',
        `https://dashboard.elering.ee/api/transmission/cross-border?${params(from, to)}`,
      ),
    );
  for (const { row: r, validAt, to: slotEnd } of observedIntervals(data.data, from, to))
    rows.push({
      provider: 'elering-capacity',
      kind: 'flow',
      area: 'EE',
      validAt,
      to: slotEnd,
      availableAt: at,
      provenance: 'observed',
      values: { fi: r.finland, lv: r.latvia, estlink1: r.estlink_1, estlink2: r.estlink_2 },
    });
  return storeObservations(rows);
}
const weatherHour = z.object({
  time: z.array(z.string()),
  temperature_2m: z.array(numberOrNull),
  wind_speed_100m: z.array(numberOrNull),
  shortwave_radiation: z.array(numberOrNull),
  cloud_cover: z.array(numberOrNull),
});
export function parseWeather(value: unknown, issuedAt: Date | null): ObservationInput[] {
  const data = z
      .array(z.object({ hourly: weatherHour }))
      .length(weatherPoints.length)
      .parse(Array.isArray(value) ? value : [value]),
    ingested = new Date();
  return data.flatMap((location, index) => {
    const point = weatherPoints[index]!,
      hourly = location.hourly;
    if (Object.values(hourly).some((values) => values.length !== hourly.time.length))
      throw new Error('WEATHER_ARRAY_LENGTH');
    return hourly.time.map((time, i) => {
      const at = new Date(time.endsWith('Z') ? time : time + 'Z');
      return {
        provider: issuedAt ? 'weather-runs' : 'weather-archive',
        kind: issuedAt ? 'weather-forecast' : 'weather-actual',
        area: point.area,
        pointId: point.id,
        validAt: at,
        to: new Date(+at + HOUR),
        issuedAt,
        availableAt: issuedAt ? new Date(+issuedAt + 8 * HOUR) : ingested,
        provenance: issuedAt ? ('as-issued' as const) : ('reanalysis' as const),
        values: {
          temperature: hourly.temperature_2m[i]!,
          wind100m: hourly.wind_speed_100m[i]!,
          solarRadiation: hourly.shortwave_radiation[i]!,
          cloudCover: hourly.cloud_cover[i]!,
        },
      };
    });
  });
}
function weatherQuery() {
  return new URLSearchParams({
    latitude: weatherPoints.map((p) => p.lat).join(','),
    longitude: weatherPoints.map((p) => p.lon).join(','),
    hourly: 'temperature_2m,wind_speed_100m,shortwave_radiation,cloud_cover',
    timezone: 'UTC',
    wind_speed_unit: 'ms',
  });
}
export async function collectWeather(from: Date, to: Date) {
  const query = weatherQuery();
  query.set('start_date', from.toISOString().slice(0, 10));
  query.set('end_date', new Date(+to - 1).toISOString().slice(0, 10));
  return storeObservations(
    parseWeather(
      await forecastJson(
        'weather-archive',
        `https://archive-api.open-meteo.com/v1/archive?${query}`,
      ),
      null,
    ).filter((row) => +row.validAt >= +from && +row.validAt < +to),
  );
}
export async function collectWeatherRun(issuedAt: Date) {
  if (+issuedAt < Date.parse('2026-04-03T00:00:00Z'))
    throw new Error('ORIGINAL_WEATHER_ARCHIVE_UNAVAILABLE');
  if (+issuedAt + 8 * HOUR > Date.now()) throw new Error('WEATHER_RUN_NOT_AVAILABLE_YET');
  const query = weatherQuery();
  query.set('models', 'gfs_global');
  query.set('run', issuedAt.toISOString().slice(0, 16));
  query.set('forecast_days', '9');
  return storeObservations(
    parseWeather(
      await forecastJson(
        'weather-runs',
        `https://single-runs-api.open-meteo.com/v1/forecast?${query}`,
      ),
      issuedAt,
    ),
  );
}
export function parseEntsoePrices(text: string, area: string): ObservationInput[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('UNSAFE_XML');
  const xml: unknown = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    removeNSPrefix: true,
  }).parse(text);
  const point = z.object({
      position: z.coerce.number().int().positive(),
      'price.amount': z.coerce.number().finite(),
    }),
    period = z.object({
      timeInterval: z.object({ start: z.string(), end: z.string() }),
      resolution: z.enum(['PT15M', 'PT30M', 'PT60M']),
      Point: z.union([point, z.array(point)]),
    }),
    series = z.object({ Period: z.union([period, z.array(period)]) });
  const doc = z
    .object({
      Publication_MarketDocument: z.object({ TimeSeries: z.union([series, z.array(series)]) }),
    })
    .parse(xml).Publication_MarketDocument;
  return [doc.TimeSeries].flat().flatMap((s) =>
    [s.Period].flat().flatMap((p) => {
      const step = p.resolution === 'PT15M' ? 900000 : p.resolution === 'PT30M' ? 1800000 : HOUR,
        start = Date.parse(p.timeInterval.start),
        end = Date.parse(p.timeInterval.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
        throw new Error('INVALID_ENTSOE_INTERVAL');
      return [p.Point].flat().map((pt) => {
        const at = new Date(start + (pt.position - 1) * step);
        if (+at + step > end) throw new Error('ENTSOE_POSITION_OUTSIDE_PERIOD');
        return {
          provider: 'entsoe',
          kind: 'price',
          area,
          validAt: at,
          to: new Date(+at + step),
          availableAt: pricePublication(at),
          provenance: 'historical-final' as const,
          values: { price: pt['price.amount'] },
        };
      });
    }),
  );
}
export async function collectEntsoe(from: Date, to: Date) {
  let count = 0;
  for (const [area, eic] of [
    ['SE1', '10Y1001A1001A44P'],
    ['SE3', '10Y1001A1001A46L'],
  ] as const) {
    const query = new URLSearchParams({
      securityToken: config.ENTSOE_TOKEN,
      documentType: 'A44',
      in_Domain: eic,
      out_Domain: eic,
      periodStart: DateTime.fromJSDate(from, { zone: 'UTC' }).toFormat('yyyyMMddHHmm'),
      periodEnd: DateTime.fromJSDate(to, { zone: 'UTC' }).toFormat('yyyyMMddHHmm'),
    });
    const rows = parseEntsoePrices(
      await forecastFetch('entsoe', `https://web-api.tp.entsoe.eu/api?${query}`),
      area,
    ).filter((r) => +r.validAt >= +from && +r.validAt < +to);
    if (!rows.length) throw new Error('EMPTY_ENTSOE_RESPONSE');
    count += await storeObservations(rows);
  }
  return count;
}
export async function collectFingrid(from: Date, to: Date) {
  let total = 0;
  const { setTimeout: delay } = await import('node:timers/promises');
  for (const [dataset, name] of [
    [193, 'consumption'],
    [192, 'production'],
    [181, 'wind'],
    [248, 'solar'],
    [188, 'nuclear'],
  ] as const) {
    let page = 1,
      more = true;
    while (more && page <= 500) {
      const query = new URLSearchParams({
          startTime: from.toISOString(),
          endTime: to.toISOString(),
          pageSize: '20000',
          page: String(page),
        }),
        data = z
          .object({
            data: z.array(
              z.object({ startTime: z.string(), endTime: z.string(), value: numberOrNull }),
            ),
            pagination: z.object({ lastPage: z.number().int() }),
          })
          .parse(
            await forecastJson(
              'fingrid',
              `https://data.fingrid.fi/api/datasets/${dataset}/data?${query}`,
              { 'x-api-key': config.FINGRID_API_KEY },
            ),
          );
      total += await storeObservations(
        data.data.map((row) => ({
          provider: 'fingrid',
          kind: 'system',
          area: 'FI',
          pointId: name,
          validAt: new Date(row.startTime),
          to: new Date(row.endTime),
          availableAt: new Date(),
          provenance: 'observed',
          values: { [name]: row.value },
        })),
      );
      more = page < data.pagination.lastPage;
      page++;
      await delay(2100);
    }
    if (more) throw new Error('FINGRID_PAGE_LIMIT');
  }
  return total;
}
