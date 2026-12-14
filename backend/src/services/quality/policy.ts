import { AppError } from '../../lib/errors.js';
import type { QualityCode } from '../../api/quality-types.js';

export const qualityPolicy = {
  baselineDays: 7,
  minimumBaselineHours: 24,
  minimumBaselineSamples: 12,
  silentHours: 3,
  floodMultiplier: 5,
  floodMinimumItems: 20,
  parseErrorThreshold: 0.2,
  duplicateThreshold: 0.8,
  sampleRetentionDays: 14,
  alertRetentionDays: 90,
  spotEurMwh: { min: -1000, max: 10000 },
  temperatureC: { min: -100, max: 65 },
  windMs: { min: 0, max: 150 },
} as const;
export const qualityText: Record<QualityCode, { et: string; en: string }> = {
  silent: {
    et: 'Allikast pole saabunud uusi kirjeid.',
    en: 'No new items have arrived from the source.',
  },
  flood: {
    et: 'Kirjete arv ületab allika tavapärast taset.',
    en: 'Item volume exceeds the observed source baseline.',
  },
  'parse-errors': {
    et: 'Allika andmete lugemisel esineb vigu.',
    en: 'Source responses contain parsing or validation errors.',
  },
  duplicates: {
    et: 'Ühes allika vastuses on palju korduvaid kirjeid.',
    en: 'Individual source responses contain many duplicate entries.',
  },
  implausible: {
    et: 'Ebausutavad väärtused jäeti salvestamata.',
    en: 'Implausible values were rejected before storage.',
  },
};
function reject() {
  throw new AppError(503, 'DATA_QUALITY_REJECTED', 'The provider returned implausible data.');
}
const inRange = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;
export function assertPlausiblePrices(prices: readonly number[]) {
  if (prices.some((n) => !inRange(n, qualityPolicy.spotEurMwh.min, qualityPolicy.spotEurMwh.max)))
    reject();
}
type Weather = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    precipitation: number;
  };
  hourly: {
    time: number[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: number[];
    temperature_2m_min: number[];
    temperature_2m_max: number[];
    precipitation_sum: number[];
    weather_code: number[];
    sunrise: number[];
    sunset: number[];
  };
};
export function assertPlausibleWeather(data: Weather) {
  const c = data.current,
    h = data.hourly,
    d = data.daily;
  if (
    !inRange(c.temperature_2m, -100, 65) ||
    !inRange(c.apparent_temperature, -120, 85) ||
    !inRange(c.wind_speed_10m, 0, 150) ||
    !inRange(c.wind_direction_10m, 0, 360) ||
    !inRange(c.precipitation, 0, 4000) ||
    h.time.length === 0 ||
    Object.values(h).some((a) => a.length !== h.time.length) ||
    Object.values(d).some((a) => a.length !== d.time.length) ||
    d.time.length === 0 ||
    h.temperature_2m.some((n) => !inRange(n, -100, 65)) ||
    h.precipitation_probability.some((n) => !inRange(n, 0, 100)) ||
    d.temperature_2m_min.some(
      (n, i) => !inRange(n, -100, 65) || !inRange(d.temperature_2m_max[i]!, n, 65),
    ) ||
    d.precipitation_sum.some((n) => !inRange(n, 0, 4000))
  )
    reject();
}
