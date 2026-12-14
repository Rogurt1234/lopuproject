import { z } from 'zod';
const boolean = z.enum(['true', 'false']).transform((value) => value === 'true');
export const environmentSchema = z.object({
  TARTU_TTS_ENABLED: boolean.default(true),
  TARTU_TTS_USE_APPROVED: boolean.default(false),
  TARTU_TTS_API_KEY: z
    .string()
    .max(2048)
    .refine((value) => !/[\r\n]/.test(value))
    .default(''),
  NARRATION_DIR: z
    .string()
    .trim()
    .min(1)
    .refine((value) => !/[\0\r\n]/.test(value))
    .default('./var/narration'),
  TARTUNLP_ENABLED: boolean.default(true),
  TARTUNLP_API_KEY: z
    .string()
    .max(2048)
    .refine((v) => !/[\r\n]/.test(v))
    .default(''),
  TRANSLATION_LOCAL_URL: z
    .union([
      z.literal(''),
      z.url().refine((value) => {
        const url = new URL(value);
        return (
          ['http:', 'https:'].includes(url.protocol) &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          url.pathname === '/'
        );
      }),
    ])
    .default(''),
  TRANSLATION_SERVICE_TOKEN: z
    .union([
      z.literal(''),
      z
        .string()
        .min(32)
        .max(2048)
        .refine((v) => !/[\r\n]/.test(v)),
    ])
    .default(''),
  TRANSLATION_TIMEOUT_MS: z.coerce.number().int().min(200).max(8000).default(7000),
  HOMMIK_ENVIRONMENT: z
    .string()
    .trim()
    .regex(/^(?:|[a-z][a-z0-9-]{0,31})$/)
    .default(''),
  ADMIN_EMAILS: z
    .string()
    .default('radevall@mail.ee')
    .transform((value) =>
      value
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  API_RATE_LIMIT: z.coerce.number().int().min(1).default(300),
  USER_RATE_LIMIT: z.coerce.number().int().min(1).default(600),
  WRITE_RATE_LIMIT: z.coerce.number().int().min(1).default(120),
  DB_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  DB_POOL_TIMEOUT_SECONDS: z.coerce.number().int().min(1).max(120).default(10),
  CIRCUIT_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(100).default(5),
  CIRCUIT_RESET_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  METRICS_TOKEN: z.string().default(''),
  SENTRY_DSN: z.union([z.literal(''), z.url()]).default(''),
  INTEGRATIONS_KEY: z.string().default(''),
  INTEGRATIONS_PREVIOUS_KEYS: z.string().max(1000).default(''),
  GOOGLE_CALENDAR_CLIENT_ID: z.string().default(''),
  GOOGLE_CALENDAR_CLIENT_SECRET: z.string().default(''),
  GOOGLE_CALENDAR_PUBLISHED: boolean.default(false),
  ESTONIA_BASEMAP_PATH: z.string().default('./assets/estonia.pmtiles'),
  ESTONIA_BASEMAP_DATE: z.iso.date().default('2026-12-07'),
  GOOGLE_CALENDAR_TEST_EMAILS: z.string().default(''),
  OUTLOOK_CLIENT_ID: z.string().default(''),
  OUTLOOK_CLIENT_SECRET: z.string().default(''),
  OUTLOOK_TENANT: z
    .string()
    .regex(/^[A-Za-z0-9.-]+$/)
    .default('common'),
  CALENDAR_WRITES_ENABLED: boolean.default(false),
  SSE_BROKER_MS: z.coerce.number().int().min(100).max(5000).default(250),
  DATABASE_URL: z
    .string()
    .refine(
      (value) => /^postgres(?:ql)?:\/\/[^/]+\/.+/.test(value),
      'Use a PostgreSQL connection URL',
    )
    .default('postgresql://hommik:hommik-local@127.0.0.1:5432/hommik'),
  SESSION_SECRET: z.string().min(32),
  FINNHUB_KEY: z.string().default(''),
  MARKET_DATA_PROVIDER: z.enum(['legacy', 'twelvedata']).default('legacy'),
  MARKET_DATA_COMMERCIAL: boolean.default(false),
  EURIBOR_REDISPLAY_APPROVED: boolean.default(false),
  TWELVE_DATA_KEY: z.string().default(''),
  TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED: boolean.default(false),
  TWELVE_DATA_LICENSED_SYMBOLS: z.string().default(''),
  TWELVE_DATA_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(1),
  TWELVE_DATA_MIN_INTERVAL_MS: z.coerce.number().int().min(0).max(60000).default(1000),
  ENTSOE_TOKEN: z.string().default(''),
  FINGRID_API_KEY: z.string().default(''),
  FORECAST_SERVICE_URL: z
    .url()
    .refine((value) => {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        return false;
      }
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        url.pathname === '/'
      );
    }, 'Forecast service URL must be an HTTP(S) origin')
    .default('http://127.0.0.1:8010'),
  FORECAST_DATA_DIR: z.string().default('../forecast/var'),
  FORECAST_SERVICE_TOKEN: z.string().default(''),
  FORECAST_ENABLED: boolean.default(true),
  FORECAST_BACKFILL_START: z.iso.date().default('2023-12-01'),
  FORECAST_HTTP_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(8000)
    .transform((value) => Math.min(value, 8000)),
  FORECAST_WEATHER_INTERVAL_MS: z.coerce.number().int().min(1500).max(60000).default(2500),
  FIRMS_MAP_KEY: z.string().default(''),
  LEGACY_TRAVEL_DATA_ENABLED: boolean.default(false),
  AISSTREAM_KEY: z.string().default(''),
  MAP_JOBS_ENABLED: boolean.default(true),
  MAP_HTTP_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(30000)
    .default(8000)
    .transform((value) => Math.min(value, 8000)),
  MAP_HISTORY_DAYS: z.coerce.number().int().min(31).max(3660).default(366),
  FINNHUB_WS_ENABLED: boolean.default(true),
  FINNHUB_WS_MAX_SYMBOLS: z.coerce.number().int().min(1).max(50).default(20),
  EVENT_BREAKING_THRESHOLD: z.coerce.number().int().min(0).max(100).default(80),
  EVENT_BREAKING_MIN_OUTLETS: z.coerce.number().int().min(1).max(20).default(3),
  STREAM_POLL_SECONDS: z.coerce.number().int().min(10).max(600).default(60),
  STREAM_RETENTION_HOURS: z.coerce.number().int().min(24).max(168).default(24),
  STREAM_MAX_CLIENTS: z.coerce.number().int().min(1).max(10000).default(2000),
  ALPHAVANTAGE_KEY: z.string().default(''),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default('127.0.0.1'),
  VITE_ORIGIN: z.url().default('http://localhost:5173'),
  PUBLIC_APP_URL: z.url().default('http://localhost:5173'),
  MEDIA_DIR: z.string().default('./var/media'),
  MEDIA_CACHE_MAX_BYTES: z.coerce.number().int().safe().positive().default(5000000000),
  IMAGE_UPLOADS_ENABLED: boolean.default(true),
  IMAGE_MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(10485760).default(3145728),
  IMAGE_STORAGE_BYTES: z.coerce.number().int().min(1024).max(1073741824).default(104857600),
  IMAGE_MAX_ASSETS: z.coerce.number().int().min(1).max(5000).default(500),
  IMAGE_CACHE_MAX_ENTRIES: z.coerce.number().int().min(16).max(512).default(128),
  CLIENT_ERRORS_ENABLED: boolean.default(true),
  CLIENT_ERROR_RETENTION_DAYS: z.coerce.number().int().min(1).max(30).default(14),
  CLIENT_ERROR_MAX_RECORDS: z.coerce.number().int().min(100).max(100000).default(10000),
  DEVICE_RELEASE_HOSTS: z.string().default(''),
  OPENSKY_LICENSED: boolean.default(false),
  OPENSKY_CLIENT_ID: z.string().default(''),
  OPENSKY_CLIENT_SECRET: z.string().default(''),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JOBS_ENABLED: boolean.default(true),
  LOG_LEVEL: z.enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  HTTP_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(60000)
    .default(8000)
    .transform((value) => Math.min(value, 8000)),
  HTTP_RETRIES: z.coerce.number().int().min(0).max(3).default(2),
  MARKET_MIN_INTERVAL_MS: z.coerce.number().int().min(0).default(12000),
  SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  ELECTRICITY_VAT_RATE: z.coerce.number().min(0).max(1).default(0.24),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default(''),
  SMTP_SECURE: boolean.default(false),
  SMTP_REQUIRE_TLS: boolean.default(true),
  SMTP_DKIM_SIGNED: boolean.default(false),
  SMTP_BOUNCE_SECRET: z.union([z.literal(''), z.string().min(32)]).default(''),
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default(''),
});

export function readEnvironment(input: NodeJS.ProcessEnv) {
  const values = { ...input };
  const warnings: { key: string; message: string }[] = [];
  const initial = environmentSchema.safeParse(values);
  if (!initial.success)
    for (const issue of initial.error.issues) {
      const key = String(issue.path[0] ?? '');
      if (
        !/^(HOMMIK_|NARRATION_|TARTU_TTS_|TARTUNLP_|TRANSLATION_|FORECAST_|FINNHUB_|ALPHAVANTAGE_|TWELVE_DATA_|FIRMS_|AISSTREAM_|OPENSKY_|SMTP_|VAPID_|GOOGLE_CALENDAR_|OUTLOOK_|CALENDAR_WRITES_|MAP_|IMAGE_|CLIENT_ERROR)/.test(
          key,
        )
      )
        continue;
      if (warnings.some((warning) => warning.key === key)) continue;
      delete values[key];
      warnings.push({ key, message: issue.message });
      if (key.startsWith('IMAGE_')) values.IMAGE_UPLOADS_ENABLED = 'false';
      if (key.startsWith('CLIENT_ERROR')) values.CLIENT_ERRORS_ENABLED = 'false';
      if (key.startsWith('FORECAST_')) {
        values.FORECAST_ENABLED = 'false';
        values.FORECAST_SERVICE_TOKEN = '';
      }
      if (key.startsWith('TARTUNLP_')) {
        values.TARTUNLP_ENABLED = 'false';
        values.TARTUNLP_API_KEY = '';
      }
      if (key.startsWith('TARTU_TTS_') || key.startsWith('NARRATION_')) {
        values.TARTU_TTS_ENABLED = 'false';
        values.TARTU_TTS_USE_APPROVED = 'false';
        values.TARTU_TTS_API_KEY = '';
      }
      if (key === 'TRANSLATION_LOCAL_URL' || key === 'TRANSLATION_SERVICE_TOKEN') {
        values.TRANSLATION_LOCAL_URL = '';
        values.TRANSLATION_SERVICE_TOKEN = '';
      }
      if (key.startsWith('FINNHUB_')) {
        values.FINNHUB_KEY = '';
        values.FINNHUB_WS_ENABLED = 'false';
      }
      if (key.startsWith('SMTP_')) {
        values.SMTP_HOST = '';
        values.SMTP_FROM = '';
      }
      if (key.startsWith('VAPID_')) {
        values.VAPID_PRIVATE_KEY = '';
        values.VAPID_PUBLIC_KEY = '';
      }
      if (key.startsWith('OPENSKY_')) values.OPENSKY_LICENSED = 'false';
      if (key.startsWith('TWELVE_DATA_')) {
        values.TWELVE_DATA_KEY = '';
        values.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED = 'false';
      }
      if (key.startsWith('MAP_')) values.MAP_JOBS_ENABLED = 'false';
      if (key.startsWith('CALENDAR_')) values.CALENDAR_WRITES_ENABLED = 'false';
    }
  return { result: environmentSchema.safeParse(values), warnings };
}
