import { languageSchema, localizedCity, requestLanguage } from '../lib/localization.js';
import { Router } from 'express';
import { requestUiLocale } from '../lib/ui-locale.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import {
  dayQuery,
  dateSchema,
  symbolSchema,
  topicSchema,
  regionSchema,
  categorySchema,
} from '../validation.js';
import { localDate } from '../lib/time.js';
import { AppError } from '../lib/errors.js';
import { getPreferences } from '../services/preferences.js';
import { getNews } from '../services/news.js';
import { getWeather } from '../services/weather.js';
import { getElectricity } from '../services/electricity.js';
import { getCurrency } from '../services/currency.js';
import {
  marketQuotes,
  instrumentSearch,
  marketDetail,
  rangeSchema,
} from '../services/market-data.js';
import { windowUnits } from '../services/electricity-pricing.js';
import { finalWindow } from '../services/energy.js';
import { requestEnergy } from '../services/request-energy.js';
import { settleSections } from '../services/sections.js';

export const dataRouter = Router({ caseSensitive: true });
const noQuery = z.object({}).strict();
dataRouter.get('/dashboard', async (req, res) => {
  noQuery.parse(req.query);
  const { layout, city, sources, watchlist, language } = await getPreferences(req.user?.id);
  const sections = await settleSections({
    news: () => getNews({ limit: 20, sort: 'top' }, req.user?.id),
    weather: () => getWeather(city, language),
    electricity: async () => getElectricity('today', req.user?.id, await requestEnergy(req)),
    markets: () => marketQuotes(watchlist),
    currency: () => getCurrency(),
    nameday: async () => {
      const date = localDate(),
        [, month, day] = date.split('-').map(Number);
      const row = await db.nameDay.findUnique({
        where: { month_day: { month: month!, day: day! } },
      });
      return { date, names: row?.names ?? [] };
    },
  });
  res.json({
    layout,
    city,
    sources,
    watchlist,
    sections,
    updatedAt: new Date().toISOString(),
    stale: Object.values(sections).some((section) => section.status !== 'ok'),
  });
});
dataRouter.get('/news/sources', async (req, res) => {
  noQuery.parse(req.query);
  res.json({
    sources: (
      await db.newsSource.findMany({
        where: { active: true },
        select: {
          id: true,
          name: true,
          language: true,
          region: true,
          category: true,
          official: true,
        },
        orderBy: { id: 'asc' },
      })
    ).map(({ official, ...source }) => ({ ...source, ...(official ? { official: true } : {}) })),
  });
});
dataRouter.get('/news', async (req, res) => {
  const query = z
    .object({
      source: z.string().min(1).max(50).optional(),
      topic: topicSchema.optional(),
      region: regionSchema.optional(),
      category: categorySchema.optional(),
      sort: z.enum(['top', 'latest']).default('top'),
      cursor: z.string().min(1).max(512).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    .strict()
    .parse(req.query);
  res.json(await getNews(query, req.user?.id));
});
dataRouter.get('/cities', async (req, res) => {
  z.object({ language: languageSchema.optional() }).strict().parse(req.query);
  res.json({
    cities: (await db.city.findMany({ orderBy: { name: 'asc' } })).map((city) =>
      localizedCity(city, requestLanguage(req, res)),
    ),
  });
});
dataRouter.get('/weather', async (req, res) => {
  const query = z
    .object({ city: z.string().min(1).max(50).optional(), language: languageSchema.optional() })
    .strict()
    .parse(req.query);
  const preferences = await getPreferences(req.user?.id);
  const city = await db.city.findUnique({ where: { id: query.city ?? preferences.city.id } });
  if (!city) throw new AppError(404, 'CITY_NOT_FOUND', 'Unknown city.');
  res.json(await getWeather(city, query.language ?? preferences.language));
});
dataRouter.get('/electricity', async (req, res) => {
  const { day } = dayQuery.parse(req.query);
  res.json(await getElectricity(day, req.user?.id, await requestEnergy(req)));
});
dataRouter.get('/electricity/window', async (req, res) => {
  const { day, hours } = dayQuery
    .extend({ hours: z.coerce.number().int().min(1).max(24).default(3) })
    .parse(req.query);
  const data = await getElectricity(day, req.user?.id, await requestEnergy(req)),
    window = finalWindow(data.prices, hours);
  if (!window)
    throw new AppError(
      404,
      'WINDOW_UNAVAILABLE',
      'No consecutive window is available for this duration.',
    );
  res.json({
    from: window.from,
    to: window.to,
    avgPrice: window.avgPrice,
    avgFinalCentsKwh: window.avgFinalCentsKwh,
    avgBreakdown: window.avgBreakdown,
    ...windowUnits(window.avgPrice),
  });
});
dataRouter.get('/markets', async (req, res) => {
  const query = z
    .object({ symbols: z.string().min(1).max(2200).optional() })
    .strict()
    .parse(req.query);
  const symbols = query.symbols
    ? z
        .array(symbolSchema)
        .max(100)
        .transform((values) => [...new Set(values)])
        .parse(query.symbols.split(','))
    : (await getPreferences(req.user?.id)).watchlist;
  res.json(await marketQuotes(symbols, requestUiLocale(req, res)));
});
dataRouter.get('/markets/search', async (req, res) => {
  const { q } = z
    .object({ q: z.string().max(100).default('') })
    .strict()
    .parse(req.query);
  res.json(await instrumentSearch(q, requestUiLocale(req, res)));
});
dataRouter.get('/markets/:symbol', async (req, res) => {
  const symbol = symbolSchema.parse(req.params.symbol),
    { range } = z
      .object({ range: rangeSchema.default('1M') })
      .strict()
      .parse(req.query);
  res.json(await marketDetail(symbol, range, requestUiLocale(req, res)));
});
dataRouter.get('/currency', async (req, res) => {
  noQuery.parse(req.query);
  res.json(await getCurrency());
});
dataRouter.get('/nameday', async (req, res) => {
  const { date } = z
    .object({ date: dateSchema.default(localDate) })
    .strict()
    .parse(req.query);
  const [, month, day] = date.split('-').map(Number);
  const row = await db.nameDay.findUnique({ where: { month_day: { month: month!, day: day! } } });
  res.json({ date, names: row?.names ?? [] });
});
