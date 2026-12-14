import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import type { Messages } from '../i18n/et';

type CodeKey = keyof Messages['weather']['codes'];

/** WMO weather interpretation codes as used by Open-Meteo. */
function codeKey(code: number): CodeKey {
  if (code === 0) return 'clear';
  if (code === 1) return 'mainlyClear';
  if (code === 2) return 'partlyCloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code >= 61 && code <= 65) return 'rain';
  if (code === 66 || code === 67) return 'freezingRain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'showers';
  if (code === 85 || code === 86) return 'snowShowers';
  return 'thunder';
}

const icons: Record<CodeKey, LucideIcon> = {
  clear: Sun,
  mainlyClear: CloudSun,
  partlyCloudy: CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  freezingRain: CloudRain,
  snow: CloudSnow,
  showers: CloudRain,
  snowShowers: CloudSnow,
  thunder: CloudLightning,
};

export function weatherInfo(code: number, t: Messages): { label: string; Icon: LucideIcon } {
  const key = codeKey(code);
  return { label: t.weather.codes[key], Icon: icons[key] };
}

/** "Wind from" direction for a meteorological bearing in degrees. */
export function windFrom(degrees: number, t: Messages): string {
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return t.weather.directions[index] ?? '';
}
