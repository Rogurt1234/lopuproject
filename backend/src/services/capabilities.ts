import { config } from '../config.js';
import { pushConfigured } from './push/configuration.js';
export function capabilities() {
  return [
    {
      id: 'tartunlp-tts',
      enabled: Boolean(config.TARTU_TTS_ENABLED && config.TARTU_TTS_USE_APPROVED),
      missing: [
        ...(!config.TARTU_TTS_ENABLED ? ['TARTU_TTS_ENABLED'] : []),
        ...(!config.TARTU_TTS_USE_APPROVED ? ['TARTU_TTS_USE_APPROVED'] : []),
      ],
    },
    {
      id: 'tartunlp-translation',
      enabled: config.TARTUNLP_ENABLED,
      missing: config.TARTUNLP_ENABLED ? [] : ['TARTUNLP_ENABLED'],
    },
    {
      id: 'argos-translation',
      enabled: Boolean(config.TRANSLATION_LOCAL_URL && config.TRANSLATION_SERVICE_TOKEN),
      missing: [
        ...(!config.TRANSLATION_LOCAL_URL ? ['TRANSLATION_LOCAL_URL'] : []),
        ...(!config.TRANSLATION_SERVICE_TOKEN ? ['TRANSLATION_SERVICE_TOKEN'] : []),
      ],
    },
    {
      id: 'forecast',
      enabled: config.FORECAST_ENABLED,
      missing:
        config.FORECAST_ENABLED && !config.FORECAST_SERVICE_TOKEN ? ['FORECAST_SERVICE_TOKEN'] : [],
    },
    {
      id: 'finnhub',
      enabled: Boolean(config.FINNHUB_KEY),
      missing: config.FINNHUB_KEY ? [] : ['FINNHUB_KEY'],
    },
    {
      id: 'alpha-vantage',
      enabled: Boolean(config.ALPHAVANTAGE_KEY),
      missing: config.ALPHAVANTAGE_KEY ? [] : ['ALPHAVANTAGE_KEY'],
    },
    {
      id: 'twelve-data',
      enabled: Boolean(config.TWELVE_DATA_KEY && config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED),
      missing: [
        ...(!config.TWELVE_DATA_KEY ? ['TWELVE_DATA_KEY'] : []),
        ...(!config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED
          ? ['TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED']
          : []),
      ],
    },
    {
      id: 'firms',
      enabled: Boolean(config.FIRMS_MAP_KEY),
      missing: config.FIRMS_MAP_KEY ? [] : ['FIRMS_MAP_KEY'],
    },
    {
      id: 'ais',
      enabled: Boolean(config.AISSTREAM_KEY),
      missing: config.AISSTREAM_KEY ? [] : ['AISSTREAM_KEY'],
    },
    {
      id: 'opensky',
      enabled: config.OPENSKY_LICENSED,
      missing: config.OPENSKY_LICENSED ? [] : ['OPENSKY_LICENSED'],
    },
    {
      id: 'entsoe',
      enabled: Boolean(config.ENTSOE_TOKEN),
      missing: config.ENTSOE_TOKEN ? [] : ['ENTSOE_TOKEN'],
    },
    {
      id: 'fingrid',
      enabled: Boolean(config.FINGRID_API_KEY),
      missing: config.FINGRID_API_KEY ? [] : ['FINGRID_API_KEY'],
    },
    {
      id: 'email',
      enabled: Boolean(config.SMTP_HOST && config.SMTP_FROM),
      missing: [
        ...(!config.SMTP_HOST ? ['SMTP_HOST'] : []),
        ...(!config.SMTP_FROM ? ['SMTP_FROM'] : []),
      ],
    },
    {
      id: 'web-push',
      enabled: pushConfigured(),
      missing: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'].filter(
        (key) => !config[key as 'VAPID_PUBLIC_KEY'],
      ),
    },
    {
      id: 'smart-home',
      enabled: Boolean(config.INTEGRATIONS_KEY),
      missing: config.INTEGRATIONS_KEY ? [] : ['INTEGRATIONS_KEY'],
    },
    {
      id: 'google-calendar',
      enabled: Boolean(config.GOOGLE_CALENDAR_CLIENT_ID && config.GOOGLE_CALENDAR_CLIENT_SECRET),
      missing: ['GOOGLE_CALENDAR_CLIENT_ID', 'GOOGLE_CALENDAR_CLIENT_SECRET'].filter(
        (key) => !config[key as 'GOOGLE_CALENDAR_CLIENT_ID'],
      ),
    },
    {
      id: 'outlook-calendar',
      enabled: Boolean(config.OUTLOOK_CLIENT_ID && config.OUTLOOK_CLIENT_SECRET),
      missing: ['OUTLOOK_CLIENT_ID', 'OUTLOOK_CLIENT_SECRET'].filter(
        (key) => !config[key as 'OUTLOOK_CLIENT_ID'],
      ),
    },
  ];
}
