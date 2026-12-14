import { languageSchema, localizedCity } from '../lib/localization.js';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { getStories, trendingTopics } from '../services/stories.js';
import { unifiedSearch } from '../services/search-results.js';
import { searchQuerySchema } from '../api/search-result-types.js';
import { applianceCosts, electricityStats } from '../services/electricity-tools.js';
import {
  currencyCodeSchema,
  convertCurrency,
  currencyHistory,
} from '../services/currency-history.js';
import { getWeather } from '../services/weather.js';
import { getPreferences } from '../services/preferences.js';
import { transportStops, transportDepartures } from '../services/transport.js';
import { departuresQuerySchema } from '../api/transport-types.js';
import { batchDepartures } from '../services/transport-live.js';
import { calendarToday } from '../services/calendar.js';
import { pushAvailability } from '../services/push/settings.js';
import { config } from '../config.js';
import { dateSchema, dayQuery, regionSchema } from '../validation.js';
import { AppError } from '../lib/errors.js';
import { settingsCatalogueQuerySchema } from '../api/settings-schema-types.js';
import { settingsCatalogue } from '../services/settings-schema.js';
import { settingsPage } from '../services/settings-page.js';
import { i18nParamsSchema } from '../api/i18n-types.js';
import { interfaceBundle } from '../services/i18n.js';
import { wantsCanonical } from '../api/conventions/negotiation.js';
import { requestContext } from '../lib/request-context.js';
export const featureRouter = Router({ caseSensitive: true });
const empty = z.object({}).strict();
featureRouter.get('/i18n/:lang', (req, res) => {
  const { lang } = i18nParamsSchema.parse(req.params);
  empty.parse(req.query);
  const supplied = new URL(req.originalUrl, 'http://hommik.local').searchParams.get('lang');
  if (wantsCanonical(req) && supplied !== null)
    z.object({ lang: z.literal(lang) }).parse({ lang: supplied });
  const context = requestContext.getStore();
  if (context) context.locale = lang;
  res.locals.uiLocale = lang;
  res.set('Content-Language', lang);
  res.set('Cache-Control', wantsCanonical(req) ? 'private, no-store' : 'private, max-age=3600');
  res.json(interfaceBundle(lang));
});
featureRouter.get('/settings/schema', async (req, res) => {
  const query = settingsCatalogueQuerySchema.parse(req.query);
  const catalogue = await settingsCatalogue();
  res.set('Cache-Control', 'private, no-store');
  res.json({ ...catalogue, ...settingsPage(catalogue.items, req, res, query) });
});
featureRouter.get('/news/stories', async (req, res) => {
  const input = z
    .object({
      limit: z.coerce.number().int().min(1).max(100).default(20),
      region: regionSchema.optional(),
    })
    .strict()
    .parse(req.query);
  res.json(await getStories(input.limit, input.region, req.user?.id));
});
featureRouter.get('/news/trending', async (req, res) => {
  empty.parse(req.query);
  res.json(await trendingTopics());
});
featureRouter.get('/search', async (req, res) => {
  const input = searchQuerySchema.parse(req.query);
  res.set('Cache-Control', 'private, no-store');
  res.json(await unifiedSearch(req, res, input));
});
featureRouter.get('/electricity/appliances', async (req, res) => {
  empty.parse(req.query);
  res.json({
    appliances: await db.appliance.findMany({ orderBy: { id: 'asc' } }),
    updatedAt: new Date().toISOString(),
    stale: false,
  });
});
featureRouter.get('/electricity/cost', async (req, res) => {
  const input = dayQuery
    .extend({
      kwh: z.coerce.number().positive().max(1000),
      durationMinutes: z.coerce.number().int().min(15).max(1440).multipleOf(15),
    })
    .parse(req.query);
  res.json(await applianceCosts(input.kwh, input.durationMinutes, input.day));
});
featureRouter.get('/electricity/stats', async (req, res) => {
  const { period } = z
    .object({ period: z.enum(['day', 'week', 'month']).default('day') })
    .strict()
    .parse(req.query);
  res.json(await electricityStats(period));
});
featureRouter.get('/currency/convert', async (req, res) => {
  const input = z
    .object({
      from: currencyCodeSchema.default('EUR'),
      to: currencyCodeSchema.default('USD'),
      amount: z.coerce.number().min(-1e12).max(1e12).default(1),
    })
    .strict()
    .parse(req.query);
  res.json(await convertCurrency(input.from, input.to, input.amount));
});
featureRouter.get('/currency/history', async (req, res) => {
  const { code, days } = z
    .object({
      code: currencyCodeSchema.default('USD'),
      days: z.coerce.number().int().min(1).max(1826).default(30),
    })
    .strict()
    .parse(req.query);
  res.json(await currencyHistory(code, days));
});
featureRouter.get('/weather/compare', async (req, res) => {
  const { cities, language } = z
    .object({
      language: languageSchema.optional(),
      cities: z
        .string()
        .min(1)
        .max(260)
        .transform((value) => [...new Set(value.split(','))])
        .pipe(z.array(z.string().min(1).max(50)).min(1).max(5)),
    })
    .strict()
    .parse(req.query);
  const preferences = await getPreferences(req.user?.id),
    rows = await db.city.findMany({ where: { id: { in: cities } } });
  if (rows.length !== cities.length)
    throw new AppError(404, 'CITY_NOT_FOUND', 'Unknown comparison city.');
  const results = await Promise.all(
    cities.map(async (id) => {
      const city = rows.find((row) => row.id === id)!;
      try {
        const result = await getWeather(city, language ?? preferences.language);
        return {
          city: result.city,
          current: result.current,
          extras: result.extras,
          error: null,
          stale: result.stale,
        };
      } catch {
        return {
          city: localizedCity(city, language ?? preferences.language),
          current: null,
          extras: null,
          error: 'WEATHER_UNAVAILABLE',
          stale: true,
        };
      }
    }),
  );
  res.json({
    cities: results.map(({ stale: _stale, ...row }) => row),
    updatedAt: new Date().toISOString(),
    stale: results.some((row) => row.stale),
  });
});
featureRouter.get('/transport/stops', async (req, res) => {
  const { q } = z
    .object({ q: z.string().max(100).default('') })
    .strict()
    .parse(req.query);
  res.json(await (await import('../services/fast-data.js')).fastData(() => transportStops(q)));
});
featureRouter.get('/transport/departures', async (req, res) => {
  const { stopId, stopIds, lat, lon } = departuresQuerySchema.parse(req.query);
  if (stopIds) {
    res.json(
      await batchDepartures(
        stopIds.split(',').map((value) => value.trim()),
        req.user?.id ?? req.device?.ownerId ?? undefined,
        lat === undefined || lon === undefined ? undefined : { lat, lon },
      ),
    );
    return;
  }
  res.json(
    await (await import('../services/fast-data.js')).fastData(() => transportDepartures(stopId!)),
  );
});
featureRouter.get('/calendar/today', async (req, res) => {
  const { date, language } = z
    .object({ date: dateSchema.optional(), language: languageSchema.optional() })
    .strict()
    .parse(req.query);
  res.json(await calendarToday(date, language ?? (await getPreferences(req.user?.id)).language));
});
featureRouter.get('/push/key', async (req, res) => {
  const enabled = (await pushAvailability(req.user?.id)).available;
  res.json({ enabled, publicKey: enabled ? config.VAPID_PUBLIC_KEY : null });
});
