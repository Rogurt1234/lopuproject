import { Router } from 'express';
import { indexHeatmapQuerySchema } from '../api/index-heatmap-types.js';
import { indexHeatmap } from '../services/index-heatmaps.js';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { getPreferences } from '../services/preferences.js';
import { getEvents, eventBriefing } from '../services/events.js';
import { marketCandles, requireInstrument } from '../services/market-candles.js';
import {
  marketHeatmap,
  marketMovers,
  marketNews,
  marketProfile,
} from '../services/market-insights.js';
import { whatIf } from '../services/investments.js';
import { marketRangeSchema, candleIntervalSchema } from '../api/v3-schemas.js';
import { serveStream } from '../services/stream.js';
import { liveMarkets } from '../services/market-live.js';
import { timeRange } from '../services/maps/geo.js';
import {
  streamTopicsSchema,
  transportLineCsvSchema,
  transportStopCsvSchema,
} from '../api/transport-types.js';
const symbol = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9^.=\-]+$/)
  .transform((value) => value.toUpperCase());
export async function parseSymbols(value: string, min = 1, max = 20) {
  const symbols = z.array(symbol).min(min).max(max).parse(value.split(','));
  if (new Set(symbols).size !== symbols.length)
    throw new AppError(400, 'DUPLICATE_SYMBOL', 'Symbols must be distinct.');
  await Promise.all(symbols.map(requireInstrument));
  return symbols;
}
export const v3Router = Router({ caseSensitive: true });
v3Router.get('/events', async (req, res) => {
  const input = z
    .object({
      since: z.iso.datetime({ offset: true }).optional(),
      language: z.enum(['et', 'en']).optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      minImportance: z.coerce.number().min(0).max(100).default(0),
      limit: z.coerce.number().int().min(1).max(200).default(100),
    })
    .strict()
    .parse(req.query);
  if (input.from || input.to) timeRange(input);
  res.json(await getEvents(input, req.user?.id));
});
v3Router.get('/events/:id/briefing', async (req, res) => {
  const id = z.string().min(1).max(100).parse(req.params.id),
    input = z
      .object({ language: z.enum(['et', 'en']).optional() })
      .strict()
      .parse(req.query),
    preferences = await getPreferences(req.user?.id);
  res.json(await eventBriefing(id, input.language ?? preferences.language, req.user?.id));
});
v3Router.get('/stream', async (req, res) => {
  const input = z
    .object({
      symbols: z.string().optional(),
      topics: streamTopicsSchema.optional(),
      lines: transportLineCsvSchema.optional(),
      stopIds: transportStopCsvSchema.optional(),
      bbox: z.string().optional(),
      zoom: z.coerce.number().int().min(0).max(22).optional(),
      lastEventId: z
        .string()
        .regex(/^\d{1,10}$/)
        .optional(),
    })
    .strict()
    .parse(req.query);
  const wantsPrices =
    !input.topics ||
    input.topics
      .split(',')
      .map((value) => value.trim())
      .includes('prices');
  const symbols =
    !wantsPrices || req.device?.ownerId === null
      ? []
      : input.symbols
        ? await parseSymbols(input.symbols)
        : req.device
          ? []
          : (await getPreferences(req.user?.id)).watchlist.slice(0, 20);
  if (symbols.length) {
    await liveMarkets.addSymbols(symbols);
    void liveMarkets.poll();
  }
  await serveStream(req, res, symbols);
});
v3Router.get('/markets/heatmap', async (req, res) => {
  const parsed = indexHeatmapQuerySchema.parse(req.query);
  if (parsed.index) {
    res.json(
      await indexHeatmap(
        parsed.index,
        parsed.language ?? (await getPreferences(req.user?.id)).language,
      ),
    );
    return;
  }
  const { universe, language } = z
    .object({
      universe: z.enum(['baltic', 'us', 'eu']).default('baltic'),
      language: z.enum(['et', 'en']).optional(),
    })
    .strict()
    .parse(req.query);
  res.json(
    await marketHeatmap(universe, language ?? (await getPreferences(req.user?.id)).language),
  );
});
v3Router.get('/markets/movers', async (req, res) => {
  const { universe, limit } = z
    .object({
      universe: z.enum(['baltic', 'us', 'eu']).default('us'),
      limit: z.coerce.number().int().min(1).max(20).default(10),
    })
    .strict()
    .parse(req.query);
  res.json(await marketMovers(universe, limit));
});
v3Router.get('/markets/whatif', async (req, res) => {
  const input = z
    .object({ symbol, amount: z.coerce.number().positive().max(1e9), date: z.iso.date() })
    .strict()
    .parse(req.query);
  res.json(await whatIf(input.symbol, input.amount, input.date));
});
v3Router.get('/markets/:symbol/candles', async (req, res) => {
  const name = symbol.parse(req.params.symbol),
    input = z
      .object({ range: marketRangeSchema.default('1M'), interval: candleIntervalSchema.optional() })
      .strict()
      .parse(req.query);
  res.json(await marketCandles(name, input.range, input.interval));
});
v3Router.get('/markets/:symbol/profile', async (req, res) => {
  const { language } = z
    .object({ language: z.enum(['et', 'en']).optional() })
    .strict()
    .parse(req.query);
  res.json(
    await marketProfile(
      symbol.parse(req.params.symbol),
      language ?? (await getPreferences(req.user?.id)).language,
    ),
  );
});
v3Router.get('/markets/:symbol/news', async (req, res) => {
  const { limit } = z
    .object({ limit: z.coerce.number().int().min(1).max(100).default(20) })
    .strict()
    .parse(req.query);
  res.json(await marketNews(symbol.parse(req.params.symbol), limit, req.user?.id));
});
