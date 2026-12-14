import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { publicFetch } from '../../lib/public-url.js';
import { config } from '../../config.js';
import { recordUpstream } from '../monitoring.js';
export const forecastSourceDefinitions = [
  {
    id: 'elering-prices',
    name: 'Elering day-ahead prices',
    attribution: 'Elering / Nord Pool',
    licenseUrl: 'https://dashboard.elering.ee/',
    gaps: [
      'SE1/SE3 are not in the Elering response. Historical prices are final snapshots, not a revision archive.',
    ],
  },
  {
    id: 'elering-system',
    name: 'Elering production and consumption',
    attribution: 'Elering AS',
    licenseUrl: 'https://dashboard.elering.ee/',
    gaps: [
      'Wind, oil shale and hydro are not separately reported by this endpoint. Historical observations have no verified original publication timestamp.',
    ],
  },
  {
    id: 'elering-capacity',
    name: 'Elering border capacity and physical flows',
    attribution: 'Elering AS',
    licenseUrl: 'https://dashboard.elering.ee/',
    gaps: [
      'FI border capacities do not split Estlink 1 and 2. Original issue times and complete maintenance notices are unavailable. Historical capacities are excluded from backtest target-time features.',
    ],
  },
  {
    id: 'entsoe',
    name: 'ENTSO-E Transparency Platform',
    attribution: 'ENTSO-E Transparency Platform / originating TSOs',
    licenseUrl:
      'https://transparency.entsoe.eu/content/static_content/Static%20content/terms%20and%20conditions/terms%20and%20conditions.html',
    gaps: [
      'A free approved token is required. Authenticated collection has not been verified without that token.',
    ],
  },
  {
    id: 'fingrid',
    name: 'Fingrid Open Data',
    attribution: 'Source Fingrid / data.fingrid.fi — CC BY 4.0',
    licenseUrl: 'https://data.fingrid.fi/en/about',
    gaps: [
      'A free x-api-key is required. Authenticated collection has not been verified without that key.',
    ],
  },
  {
    id: 'weather-archive',
    name: 'Open-Meteo historical weather',
    attribution: 'Open-Meteo / ECMWF ERA5 — CC BY 4.0',
    licenseUrl: 'https://open-meteo.com/en/terms',
    gaps: [
      'Hosted free API is noncommercial only. Reanalysis is excluded from future-target backtest features.',
    ],
  },
  {
    id: 'weather-runs',
    name: 'Open-Meteo original GFS forecasts',
    attribution: 'Open-Meteo / NOAA GFS — CC BY 4.0',
    licenseUrl: 'https://open-meteo.com/en/docs/single-runs-api',
    gaps: [
      'Original single-run archive starts April 2026. Earlier reconstructed hindcasts are excluded. Conservative availability is initialization plus eight hours.',
    ],
  },
  {
    id: 'fuel-carbon',
    name: 'TTF gas and EU carbon',
    attribution: 'No verified free reusable daily source',
    licenseUrl: 'https://www.eex.com/en/market-data',
    gaps: [
      'No verified free source with suitable redistribution rights and three-year daily history; excluded from model.',
    ],
  },
] as const;
export type ForecastSourceId = (typeof forecastSourceDefinitions)[number]['id'];
export function forecastSourceConfigured(id: ForecastSourceId) {
  return id === 'entsoe'
    ? Boolean(config.ENTSOE_TOKEN)
    : id === 'fingrid'
      ? Boolean(config.FINGRID_API_KEY)
      : id !== 'fuel-carbon';
}
export async function initializeForecastSources() {
  for (const item of forecastSourceDefinitions) {
    const data = {
      name: item.name,
      attribution: item.attribution,
      licenseUrl: item.licenseUrl,
      gaps: [...item.gaps],
      configured: forecastSourceConfigured(item.id),
    };
    await databaseWrite(() =>
      db.forecastSource.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          ...data,
          lastError: data.configured ? null : 'NOT_CONFIGURED_OR_UNAVAILABLE',
        },
        update: {
          ...data,
          ...(!data.configured
            ? { available: false, lastError: 'NOT_CONFIGURED_OR_UNAVAILABLE' }
            : {}),
        },
      }),
    );
  }
}
export async function recordForecastSource(
  id: ForecastSourceId,
  success: boolean,
  code: string | null = null,
) {
  const definition = forecastSourceDefinitions.find((source) => source.id === id)!;
  const data = {
    configured: forecastSourceConfigured(id),
    available: success,
    lastAttemptAt: new Date(),
    lastError: code,
    ...(success ? { lastSuccessAt: new Date() } : {}),
  };
  await databaseWrite(() =>
    db.forecastSource.upsert({
      where: { id },
      create: { ...definition, gaps: [...definition.gaps], ...data },
      update: data,
    }),
  );
}
export async function forecastFetch(
  id: ForecastSourceId,
  url: string,
  headers: Record<string, string> = {},
) {
  await (await import('../flags/index.js')).assertFeatureRule('integration.forecast');
  if (id === 'entsoe' || id === 'fingrid')
    await (await import('../flags/index.js')).assertFeatureRule('integration.' + id);
  if (!forecastSourceConfigured(id)) throw new Error('FORECAST_SOURCE_NOT_CONFIGURED');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await publicFetch(url, {
        headers: { 'User-Agent': 'Hommik/9.0 educational electricity forecasting', ...headers },
        timeoutMs: config.FORECAST_HTTP_TIMEOUT_MS,
        maxBytes: 24_000_000,
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('HTTP_' + response.status);
      }
      const text = await response.text();
      await recordForecastSource(id, true);
      await recordUpstream(new URL(url).host, true);
      return text;
    } catch (error) {
      const code =
        error instanceof Error && /^HTTP_\d+$/.test(error.message) ? error.message : 'FETCH_FAILED';
      if (attempt === 1 || /^HTTP_4/.test(code)) {
        await recordForecastSource(id, false, code);
        await recordUpstream(new URL(url).host, false);
        throw new Error('FORECAST_' + id + '_' + code);
      }
      await delay(500);
    }
  }
  throw new Error('FORECAST_FETCH_FAILED');
}
export async function forecastJson(
  id: ForecastSourceId,
  url: string,
  headers?: Record<string, string>,
): Promise<unknown> {
  return JSON.parse(await forecastFetch(id, url, headers)) as unknown;
}
export const numberOrNull = z.number().finite().nullable();
export const weatherPoints = [
  { id: 'tallinn', area: 'EE', lat: 59.437, lon: 24.754 },
  { id: 'saaremaa', area: 'EE', lat: 58.25, lon: 22.49 },
  { id: 'tartu', area: 'EE', lat: 58.378, lon: 26.729 },
  { id: 'narva', area: 'EE', lat: 59.377, lon: 28.19 },
  { id: 'helsinki', area: 'FI', lat: 60.17, lon: 24.938 },
  { id: 'turku', area: 'FI', lat: 60.451, lon: 22.267 },
  { id: 'oulu', area: 'FI', lat: 65.012, lon: 25.465 },
  { id: 'vaasa', area: 'FI', lat: 63.096, lon: 21.616 },
  { id: 'riga', area: 'LV', lat: 56.95, lon: 24.106 },
  { id: 'vilnius', area: 'LT', lat: 54.687, lon: 25.279 },
] as const;
