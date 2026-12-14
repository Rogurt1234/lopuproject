import { localizedCity } from '../lib/localization.js';
import { z } from 'zod';
import { DateTime } from 'luxon';
import type { City } from '@prisma/client';
import { fetchJson } from '../lib/http.js';
import { cached } from './cache.js';
import { ZONE } from '../lib/time.js';
import { weatherExtras } from './weather-extras.js';
import { assertPlausibleWeather } from './quality/policy.js';

const currentSchema = z.object({
  tempC: z.number(),
  feelsLikeC: z.number(),
  windMs: z.number(),
  windDir: z.number(),
  precipMm: z.number(),
  code: z.number(),
});
export const weatherDataSchema = z.object({
  current: currentSchema,
  hourly: z.array(
    z.object({ time: z.string(), tempC: z.number(), precipProb: z.number(), code: z.number() }),
  ),
  daily: z.array(
    z.object({
      date: z.string(),
      minC: z.number(),
      maxC: z.number(),
      precipMm: z.number(),
      code: z.number(),
      sunrise: z.string(),
      sunset: z.string(),
    }),
  ),
});
const upstream = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    wind_speed_10m: z.number(),
    wind_direction_10m: z.number(),
    precipitation: z.number(),
    weather_code: z.number(),
  }),
  hourly: z.object({
    time: z.array(z.number()),
    temperature_2m: z.array(z.number()),
    precipitation_probability: z.array(z.number()),
    weather_code: z.array(z.number()),
  }),
  daily: z.object({
    time: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    precipitation_sum: z.array(z.number()),
    weather_code: z.array(z.number()),
    sunrise: z.array(z.number()),
    sunset: z.array(z.number()),
  }),
});
export function describeWeather(code: number, language: 'et' | 'en') {
  const descriptions: Record<number, [string, string]> = {
    0: ['Selge', 'Clear sky'],
    1: ['Peamiselt selge', 'Mainly clear'],
    2: ['Osaliselt pilves', 'Partly cloudy'],
    3: ['Pilves', 'Overcast'],
    45: ['Udu', 'Fog'],
    48: ['Härmatisega udu', 'Depositing rime fog'],
    51: ['Nõrk uduvihm', 'Light drizzle'],
    53: ['Uduvihm', 'Moderate drizzle'],
    55: ['Tugev uduvihm', 'Dense drizzle'],
    56: ['Nõrk jäätuv uduvihm', 'Light freezing drizzle'],
    57: ['Tugev jäätuv uduvihm', 'Dense freezing drizzle'],
    61: ['Nõrk vihm', 'Slight rain'],
    63: ['Vihm', 'Moderate rain'],
    65: ['Tugev vihm', 'Heavy rain'],
    66: ['Nõrk jäätuv vihm', 'Light freezing rain'],
    67: ['Tugev jäätuv vihm', 'Heavy freezing rain'],
    71: ['Nõrk lumesadu', 'Slight snowfall'],
    73: ['Lumesadu', 'Moderate snowfall'],
    75: ['Tugev lumesadu', 'Heavy snowfall'],
    77: ['Lumeterad', 'Snow grains'],
    80: ['Nõrgad vihmahood', 'Slight rain showers'],
    81: ['Vihmahood', 'Moderate rain showers'],
    82: ['Tugevad vihmahood', 'Violent rain showers'],
    85: ['Nõrgad lumehood', 'Slight snow showers'],
    86: ['Tugevad lumehood', 'Heavy snow showers'],
    95: ['Äike', 'Thunderstorm'],
    96: ['Äike nõrga rahega', 'Thunderstorm with slight hail'],
    99: ['Äike tugeva rahega', 'Thunderstorm with heavy hail'],
  };
  return (descriptions[code] ?? ['Teadmata', 'Unknown'])[language === 'et' ? 0 : 1];
}
export async function getWeather(city: City, language: 'et' | 'en') {
  await (await import('./flags/index.js')).assertFeatureRule('data.weather');
  const result = await cached(
    `weather:${city.id}`,
    15 * 60_000,
    weatherDataSchema.parse,
    async () => {
      const params = new URLSearchParams({
        latitude: String(city.lat),
        longitude: String(city.lon),
        current:
          'temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m',
        hourly: 'temperature_2m,precipitation_probability,weather_code',
        daily:
          'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,sunrise,sunset',
        wind_speed_unit: 'ms',
        timezone: ZONE,
        timeformat: 'unixtime',
        forecast_days: '7',
      });
      const data = upstream.parse(
        await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`),
      );
      assertPlausibleWeather(data);
      const c = data.current,
        h = data.hourly,
        d = data.daily;
      const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
      return weatherDataSchema.parse({
        current: {
          tempC: c.temperature_2m,
          feelsLikeC: c.apparent_temperature,
          windMs: c.wind_speed_10m,
          windDir: c.wind_direction_10m,
          precipMm: c.precipitation,
          code: c.weather_code,
        },
        hourly: h.time.map((time, i) => ({
          time: iso(time),
          tempC: h.temperature_2m[i],
          precipProb: h.precipitation_probability[i],
          code: h.weather_code[i],
        })),
        daily: d.time.map((time, i) => ({
          date: DateTime.fromSeconds(time, { zone: ZONE }).toISODate(),
          minC: d.temperature_2m_min[i],
          maxC: d.temperature_2m_max[i],
          precipMm: d.precipitation_sum[i],
          code: d.weather_code[i],
          sunrise: iso(d.sunrise[i]!),
          sunset: iso(d.sunset[i]!),
        })),
      });
    },
  );
  const hour = DateTime.now().setZone(ZONE).startOf('hour').toMillis();
  const today = result.data.daily[0]!;
  const extras = await weatherExtras(city, language, {
    sunrise: today.sunrise,
    sunset: today.sunset,
  });
  return {
    city: localizedCity(city, language),
    current: {
      ...result.data.current,
      description: describeWeather(result.data.current.code, language),
    },
    hourly: result.data.hourly.filter((entry) => Date.parse(entry.time) >= hour).slice(0, 24),
    daily: result.data.daily,
    updatedAt: result.updatedAt,
    stale: result.stale || extras.stale,
    extras,
  };
}
