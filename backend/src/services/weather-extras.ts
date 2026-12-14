import { z } from 'zod';
import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { XMLParser } from 'fast-xml-parser';
import type { City } from '@prisma/client';
import { cached } from './cache.js';
import { fetchJson, fetchText } from '../lib/http.js';
import { ZONE } from '../lib/time.js';
const nullable = z
  .number()
  .nullable()
  .optional()
  .transform((value) => value ?? null);
const airSchema = z.object({
  pm25: nullable,
  pm10: nullable,
  europeanAqi: nullable,
  alderPollen: nullable,
  birchPollen: nullable,
  grassPollen: nullable,
});
const warningSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  from: z.string().nullable(),
  to: z.string().nullable(),
  severity: z.string(),
});
export function parseWarnings(xml: string, language: 'et' | 'en') {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unsafe warning XML');
  const parsed: unknown = new XMLParser({ parseTagValue: false, processEntities: false }).parse(
    xml,
  );
  const root = z
    .object({ warnings: z.union([z.string(), z.object({ warning: z.unknown().optional() })]) })
    .parse(parsed).warnings;
  const raw =
    typeof root === 'string'
      ? []
      : root.warning === undefined
        ? []
        : Array.isArray(root.warning)
          ? root.warning
          : [root.warning];
  return raw.map((value) => {
    const item = z
      .object({
        area_est: z.string(),
        area_eng: z.string().optional(),
        content_est: z.string(),
        content_eng: z.string().optional(),
      })
      .parse(value);
    const description =
      language === 'et' ? item.content_est : (item.content_eng ?? item.content_est);
    const dates = [...description.matchAll(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/g)].map((match) =>
      DateTime.fromFormat(match[0], 'yyyy-MM-dd HH:mm', { zone: ZONE }).toISO(),
    );
    return {
      id: createHash('sha256')
        .update(item.area_est + item.content_est)
        .digest('hex')
        .slice(0, 24),
      title: language === 'et' ? item.area_est : (item.area_eng ?? item.area_est),
      description,
      from: dates[0] ?? null,
      to: dates[1] ?? null,
      severity: 'unspecified',
    };
  });
}
export async function weatherExtras(
  city: City,
  language: 'et' | 'en',
  sun: { sunrise: string; sunset: string },
) {
  const results = await Promise.allSettled([
    cached(`air:${city.id}`, 15 * 60_000, airSchema.parse, async () => {
      const data = z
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
        .parse(
          await fetchJson(
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=pm2_5,pm10,european_aqi,alder_pollen,birch_pollen,grass_pollen`,
          ),
        ).current;
      return {
        pm25: data.pm2_5,
        pm10: data.pm10,
        europeanAqi: data.european_aqi,
        alderPollen: data.alder_pollen,
        birchPollen: data.birch_pollen,
        grassPollen: data.grass_pollen,
      };
    }),
    cached(
      `uv:${city.id}`,
      60 * 60_000,
      z.object({ uvIndexMax: z.number().nullable() }).parse,
      async () => {
        const data = z
          .object({ daily: z.object({ uv_index_max: z.array(z.number().nullable()) }) })
          .parse(
            await fetchJson(
              `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=uv_index_max&timezone=Europe%2FTallinn&forecast_days=1`,
            ),
          );
        return { uvIndexMax: data.daily.uv_index_max[0] ?? null };
      },
    ),
    cached(`warnings:${language}`, 10 * 60_000, z.array(warningSchema).parse, async () =>
      parseWarnings(
        await fetchText('https://www.ilmateenistus.ee/ilma_andmed/xml/hoiatus.php'),
        language,
      ),
    ),
  ]);
  const air = results[0],
    uv = results[1],
    warnings = results[2];
  return {
    airQuality: {
      ...(air.status === 'fulfilled'
        ? air.value.data
        : {
            pm25: null,
            pm10: null,
            europeanAqi: null,
            alderPollen: null,
            birchPollen: null,
            grassPollen: null,
          }),
      available: air.status === 'fulfilled',
      stale: air.status === 'rejected' || air.value.stale,
    },
    sun: {
      ...sun,
      dayLengthMinutes: Math.max(0, (Date.parse(sun.sunset) - Date.parse(sun.sunrise)) / 60000),
      uvIndexMax: uv.status === 'fulfilled' ? uv.value.data.uvIndexMax : null,
    },
    warnings: warnings.status === 'fulfilled' ? warnings.value.data : [],
    warningsAvailable: warnings.status === 'fulfilled',
    stale: results.some((result) => result.status === 'rejected' || result.value.stale),
  };
}
