import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { marketEntitlementError, licensedMarketMode } from '../market-policy.js';
import { dailyDefinitions } from '../daily/definitions.js';
import { effectiveFeatures } from '../flags/index.js';
import { sourceFlagBlock } from '../flags/sources.js';
import type { FeatureSubject } from '../../api/feature-types.js';
export const definitions = [
  ...dailyDefinitions,
  [
    'euribor',
    'Euribor / Bank of Finland',
    'Bank of Finland / European Money Markets Institute; 24-hour delayed data; commercial redistribution requires EMMI permission',
    'https://www.suomenpankki.fi/en/statistics/interest-rates-and-exchange-rates/euribor-rates/',
  ],
  [
    'tartunlp-tts',
    'TartuNLP Neurokõne',
    'TartuNLP, University of Tartu; prior written permission required for commercial use; original publisher rights apply',
    'https://api.tartunlp.ai/text-to-speech/openapi.json',
  ],
  [
    'api.tartunlp.ai',
    'TartuNLP translation',
    'TartuNLP, University of Tartu; machine translation; original RSS publisher rights apply',
    'https://tartunlp.ai/data-protection-policy',
  ],
  [
    'translation.local',
    'Local Argos translation',
    'Argos Translate; installed model notices apply; original RSS publisher rights apply',
    'https://github.com/argosopentech/argos-translate',
  ],
  [
    'market-data',
    'Market data',
    'Data provided by Twelve Data (approved external-display agreement); legacy sources for personal development only',
    'https://twelvedata.com/terms',
  ],
  [
    'news-events',
    'Hommik news events',
    'Hommik; original RSS publishers retain their rights',
    'https://news.err.ee/',
  ],
  [
    'usgs',
    'USGS',
    'U.S. Geological Survey — public domain',
    'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
  ],
  [
    'eonet',
    'NASA EONET',
    'NASA EONET; retain original event-source credits',
    'https://eonet.gsfc.nasa.gov/docs/v3',
  ],
  [
    'gdacs',
    'GDACS',
    'Global Disaster Awareness and Coordination System, GDACS',
    'https://www.gdacs.org/documents/2025/GDACS_Terms_of_use_Mar_25.pdf',
  ],
  [
    'firms',
    'NASA FIRMS',
    'NASA/LANCE/FIRMS; NASA VIIRS active fire detections',
    'https://www.earthdata.nasa.gov/data/tools/firms/citation',
  ],
  [
    'gdelt',
    'GDELT',
    'GDELT Project — https://www.gdeltproject.org/',
    'https://www.gdeltproject.org/about.html',
  ],
  [
    'weather-ee',
    'Keskkonnaagentuur',
    'Keskkonnaagentuur / Estonian Environment Agency',
    'https://www.ilmateenistus.ee/teenused/avaandmed/',
  ],
  [
    'meteoalarm',
    'Meteoalarm',
    'EUMETNET / Meteoalarm and originating national meteorological services — CC BY 4.0',
    'https://meteoalarm.org/en/live/page/terms-and-conditions',
  ],
  [
    'opensky',
    'OpenSky Network',
    'OpenSky Network contributors; written operational license required',
    'https://opensky-network.org/about/terms-of-use',
  ],
  [
    'aisstream',
    'AISStream',
    'AISStream — provider API terms; global receiver coverage is incomplete',
    'https://aisstream.io/documentation',
  ],
  [
    'infrastructure',
    'Baltic infrastructure',
    'Operator reference facts; © OpenStreetMap contributors — ODbL 1.0; schematic routes',
    'https://www.openstreetmap.org/copyright',
  ],
  [
    'country-reference',
    'Country reference',
    'mledoze countries — ODbL 1.0; GeoNames — CC BY 4.0; Natural Earth — public domain',
    'https://github.com/mledoze/countries',
  ],
  [
    'worldbank',
    'World Bank',
    'World Bank WDI — CC BY 4.0, indicator-specific terms apply',
    'https://data.worldbank.org/summary-terms-of-use',
  ],
  [
    'stat-ee',
    'Statistics Estonia',
    'Source: Statistics Estonia; VKK12; retain reference period',
    'https://www.stat.ee/en/about-statistics/principles-and-legal-basis/terms-use',
  ],
  [
    'mfa',
    'Estonian MFA',
    'Estonian Ministry of Foreign Affairs / Reisi Targalt — source links and presence metadata only',
    'https://reisitargalt.vm.ee/',
  ],
  [
    'elering',
    'Elering',
    'Source: Elering AS / Elering Live; public dashboard provider terms',
    'https://dashboard.elering.ee/',
  ],
  [
    'ecb',
    'European Central Bank',
    'Source: ECB — statistics reuse policy',
    'https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html',
  ],
  [
    'fed',
    'Federal Reserve',
    'Source: Board of Governors of the Federal Reserve System',
    'https://www.federalreserve.gov/',
  ],
  [
    'boe',
    'Bank of England',
    'Source: Bank of England — provider terms',
    'https://www.bankofengland.co.uk/legal',
  ],
  [
    'commodities',
    'Commodity futures',
    'Yahoo Finance and underlying exchanges; personal/noncommercial provider terms',
    'https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html',
  ],
  [
    'eurostat',
    'Eurostat',
    'Source: Eurostat / European Commission — CC BY 4.0; retain dataset and period',
    'https://ec.europa.eu/eurostat/help/copyright-notice',
  ],
  [
    'capital-weather',
    'Open-Meteo',
    'Weather data by Open-Meteo.com — CC BY 4.0; noncommercial endpoint terms',
    'https://open-meteo.com/en/terms',
  ],
  [
    'ecb-fx',
    'Frankfurter / ECB',
    'Frankfurter / European Central Bank reference rates',
    'https://frankfurter.dev/',
  ],
] as const;
export type SourceId = (typeof definitions)[number][0];
export function sourceConfigured(id: string) {
  if (id === 'roads-ee') return config.LEGACY_TRAVEL_DATA_ENABLED;
  if (id === 'euribor') return !config.MARKET_DATA_COMMERCIAL || config.EURIBOR_REDISPLAY_APPROVED;
  return id === 'tartunlp-tts'
    ? Boolean(config.TARTU_TTS_ENABLED && config.TARTU_TTS_USE_APPROVED)
    : id === 'api.tartunlp.ai'
      ? config.TARTUNLP_ENABLED
      : id === 'translation.local'
        ? Boolean(config.TRANSLATION_LOCAL_URL && config.TRANSLATION_SERVICE_TOKEN)
        : id === 'market-data'
          ? !marketEntitlementError()
          : id === 'commodities' && licensedMarketMode()
            ? false
            : id === 'firms'
              ? Boolean(config.FIRMS_MAP_KEY)
              : id === 'opensky'
                ? config.OPENSKY_LICENSED
                : id === 'aisstream'
                  ? Boolean(config.AISSTREAM_KEY)
                  : true;
}
export async function seedSources() {
  for (const [id, name, attribution, licenseUrl] of definitions) {
    const configured = sourceConfigured(id);
    await databaseWrite(() =>
      db.dataSourceState.upsert({
        where: { id },
        create: {
          id,
          name,
          attribution,
          licenseUrl,
          configured,
          available: ['infrastructure', 'country-reference'].includes(id),
        },
        update: {
          name,
          attribution,
          licenseUrl,
          configured,
          ...(!configured
            ? {
                available: false,
                lastError:
                  id === 'market-data' || id === 'commodities'
                    ? 'MARKET_DISPLAY_LICENSE_REQUIRED'
                    : id === 'tartunlp-tts'
                      ? config.TARTU_TTS_ENABLED
                        ? 'LICENSE_REQUIRED'
                        : 'NOT_CONFIGURED'
                      : id === 'opensky' || id === 'euribor'
                        ? 'LICENSE_REQUIRED'
                        : 'KEY_NOT_CONFIGURED',
              }
            : {}),
        },
      }),
    );
  }
}
export async function recordSource(id: SourceId, success: boolean, error: string | null = null) {
  const definition = definitions.find((item) => item[0] === id)!;
  const now = new Date(),
    data = {
      available: success,
      configured: sourceConfigured(id),
      lastAttemptAt: now,
      lastError: error,
      ...(success ? { lastSuccessAt: now } : {}),
    };
  return databaseWrite(() =>
    db.dataSourceState.upsert({
      where: { id },
      create: {
        id,
        name: definition[1],
        attribution: definition[2],
        licenseUrl: definition[3],
        ...data,
      },
      update: data,
    }),
  );
}
export async function sourceHealth(subject?: FeatureSubject) {
  const decisions = new Map((await effectiveFeatures(subject)).flags.map((row) => [row.key, row]));
  const states = await db.dataSourceState.findMany(),
    byId = new Map(states.map((row) => [row.id, row]));
  return definitions.map(([id, name, attribution, licenseUrl]) => {
    const row = byId.get(id);
    const blocked = sourceFlagBlock(id, decisions);
    return {
      id,
      name,
      attribution,
      licenseUrl,
      configured: sourceConfigured(id),
      available: !blocked && sourceConfigured(id) && Boolean(row?.available),
      lastAttemptAt: row?.lastAttemptAt?.toISOString() ?? null,
      lastSuccessAt: row?.lastSuccessAt?.toISOString() ?? null,
      lastError:
        blocked ??
        (sourceConfigured(id)
          ? (row?.lastError ?? null)
          : id === 'tartunlp-tts'
            ? config.TARTU_TTS_ENABLED
              ? 'LICENSE_REQUIRED'
              : 'NOT_CONFIGURED'
            : id === 'opensky' || id === 'euribor'
              ? 'LICENSE_REQUIRED'
              : 'KEY_NOT_CONFIGURED'),
    };
  });
}
