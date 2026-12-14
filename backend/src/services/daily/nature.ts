import { z } from 'zod';
import type { City } from '@prisma/client';
import { provider, sourceJson } from '../maps/provider.js';
import { dailyMeta } from './meta.js';
import { airDataSchema, kpDataSchema } from '../../api/daily-types.js';
const nullable = z
  .number()
  .nullable()
  .optional()
  .transform((value) => value ?? null);
const kpUrl = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
  forecastUrl = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
const isoUtc = (value: string) =>
  new Date(
    (/[Zz]|[+-]\d{2}:?\d{2}$/.test(value) ? value : value + 'Z').replace(' ', 'T'),
  ).toISOString();
export function parseKp(observed: unknown, forecast: unknown, now = Date.now()) {
  const rows = z
    .array(z.unknown())
    .parse(observed)
    .flatMap((value) => {
      const row = z.array(z.string()).safeParse(value);
      if (!row.success) return [];
      let time: number;
      try {
        time = Date.parse(isoUtc(row.data[0] ?? ''));
      } catch {
        return [];
      }
      const kp = Number(row.data[1]);
      return Number.isFinite(time) &&
        Number.isFinite(kp) &&
        kp >= 0 &&
        kp <= 9 &&
        time <= now &&
        time >= now - 6 * 3600000
        ? [{ time: new Date(time).toISOString(), kp }]
        : [];
    })
    .sort((a, b) => b.time.localeCompare(a.time));
  const predictions = z
    .array(z.unknown())
    .parse(forecast)
    .flatMap((value) => {
      const row = z
        .object({
          time_tag: z.string(),
          kp: z.coerce.number().min(0).max(9),
          observed: z.enum(['observed', 'estimated', 'predicted']),
        })
        .safeParse(value);
      if (!row.success) return [];
      try {
        const time = isoUtc(row.data.time_tag);
        return Date.parse(time) >= now - 3 * 3600000 && Date.parse(time) <= now + 3 * 86400000
          ? [{ time, kp: row.data.kp, kind: row.data.observed }]
          : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.time.localeCompare(b.time));
  return kpDataSchema.parse({ current: rows[0] ?? null, forecast: predictions });
}
export const aurora = async () => {
  const result = await provider('kp', 'daily:kp', 900000, kpDataSchema.parse, async () => {
    const [observed, forecast] = await Promise.all([sourceJson(kpUrl), sourceJson(forecastUrl)]);
    return parseKp(observed, forecast);
  });
  const current =
    result.data?.current &&
    Date.now() - Date.parse(result.data.current.time) < 6 * 3600000 &&
    Date.parse(result.data.current.time) <= Date.now()
      ? result.data.current
      : null;
  return {
    current,
    forecast: result.data?.forecast ?? [],
    ...dailyMeta('kp', kpUrl, result),
    available: Boolean(
      current || result.data?.forecast.some((row) => Date.parse(row.time) > Date.now()),
    ),
  };
};
export async function airQuality(city: City) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=pm2_5,pm10,european_aqi,alder_pollen,birch_pollen,grass_pollen`;
  const result = await provider(
    'air-ee',
    `daily:air:${city.id}`,
    900000,
    airDataSchema.parse,
    async () => {
      const raw = z
        .object({
          current: z.object({
            pm2_5: nullable,
            pm10: nullable,
            european_aqi: nullable,
            alder_pollen: nullable,
            birch_pollen: nullable,
            grass_pollen: nullable,
          }),
        })
        .parse(await sourceJson(url)).current;
      return {
        pm25: raw.pm2_5,
        pm10: raw.pm10,
        europeanAqi: raw.european_aqi,
        alderPollen: raw.alder_pollen,
        birchPollen: raw.birch_pollen,
        grassPollen: raw.grass_pollen,
      };
    },
  );
  return {
    ...(result.data ?? {
      pm25: null,
      pm10: null,
      europeanAqi: null,
      alderPollen: null,
      birchPollen: null,
      grassPollen: null,
    }),
    ...dailyMeta('air-ee', url, result),
  };
}
export async function nature(city: City) {
  const [air, kp] = await Promise.all([airQuality(city), aurora()]);
  return {
    city,
    air,
    aurora: kp,
    updatedAt: [air.updatedAt, kp.updatedAt].sort()[0]!,
    stale: air.stale || kp.stale,
  };
}
const slotsSchema = z.array(
  z.object({ time: z.iso.datetime(), precipMm: z.number().nonnegative().nullable() }),
);
export function parseNowcast(value: unknown) {
  const raw = z
    .object({
      minutely_15: z.object({
        time: z.array(z.string()),
        precipitation: z.array(z.number().nonnegative().nullable()),
      }),
    })
    .parse(value).minutely_15;
  if (raw.time.length !== raw.precipitation.length)
    throw new Error('Nowcast array length mismatch');
  return slotsSchema.parse(
    raw.time.map((time, i) => ({ time: isoUtc(time), precipMm: raw.precipitation[i] })),
  );
}
export async function nowcast(lat: number, lon: number) {
  lat = Number(lat.toFixed(3));
  lon = Number(lon.toFixed(3));
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&minutely_15=precipitation&forecast_minutely_15=12&timezone=UTC`;
  const result = await provider(
      'nowcast',
      `daily:nowcast:${lat}:${lon}`,
      300000,
      slotsSchema.parse,
      () => sourceJson(url).then(parseNowcast),
    ),
    start = Math.ceil(Date.now() / 900000) * 900000;
  const slots = (result.data ?? [])
      .filter((row) => Date.parse(row.time) >= start && Date.parse(row.time) < start + 2 * 3600000)
      .slice(0, 8),
    rain = slots.find((row) => row.precipMm !== null && row.precipMm >= 0.1);
  const covered = slots.length === 8 && slots.some((row) => row.precipMm !== null);
  return {
    location: { lat, lon },
    method: 'model' as const,
    resolutionMinutes: 15 as const,
    slots,
    rainStartsAt: rain?.time ?? null,
    rainStartsInMinutes: rain
      ? Math.max(0, Math.ceil((Date.parse(rain.time) - Date.now()) / 60000))
      : null,
    ...dailyMeta('nowcast', url, result, covered ? null : 'INCOMPLETE_FORECAST_COVERAGE'),
    available: covered && Boolean(result.data),
  };
}
