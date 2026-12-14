import { Router } from 'express';
import { z } from 'zod';
import { localDate } from '../lib/time.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { getPreferences } from '../services/preferences.js';
import { transitStatus } from '../services/daily/national-transit.js';
import { airport } from '../services/daily/airport.js';
import { radar, radarTile } from '../services/daily/radar.js';
import { nature, nowcast } from '../services/daily/nature.js';
import { publicHolidays } from '../services/daily/holidays.js';
import { fastData } from '../services/fast-data.js';
import { requestUiLocale } from '../lib/ui-locale.js';
export const dailyRouter = Router({ caseSensitive: true });
const today = () => localDate();
dailyRouter.get('/transport/status', async (_req, res) => {
  res.json(await fastData(transitStatus));
});
dailyRouter.get('/transport/airport', async (req, res) => {
  const query = z
    .object({
      date: z.iso.date().default(today),
      direction: z.enum(['departures', 'arrivals']).default('departures'),
    })
    .strict()
    .parse(req.query);
  res.json(await fastData(() => airport(query.direction, query.date, requestUiLocale(req, res))));
});
dailyRouter.get('/weather/radar', async (_req, res) => {
  res.json(await radar());
});
dailyRouter.get('/weather/radar/tiles/:time/:z/:x/:y.png', async (req, res) => {
  const v = z
    .object({
      time: z.coerce.number().int().positive(),
      z: z.coerce.number().int().min(0).max(7),
      x: z.coerce.number().int().nonnegative(),
      y: z.coerce.number().int().nonnegative(),
    })
    .strict()
    .parse(req.params);
  const tile = await radarTile(v.time, v.z, v.x, v.y);
  res
    .set({
      'Content-Type': 'image/png',
      'Cache-Control': 'public,max-age=60',
      'X-Data-Stale': String(tile.stale),
    })
    .send(tile.bytes);
});
dailyRouter.get('/weather/nowcast', async (req, res) => {
  const query = z
    .object({
      lat: z.coerce.number().min(-90).max(90).optional(),
      lon: z.coerce.number().min(-180).max(180).optional(),
    })
    .strict()
    .refine((v) => (v.lat === undefined) === (v.lon === undefined), 'Both coordinates are required')
    .parse(req.query);
  const prefs = query.lat === undefined && req.user ? await getPreferences(req.user.id) : null;
  res.json(
    await nowcast(
      query.lat ?? prefs?.location.lat ?? 59.437,
      query.lon ?? prefs?.location.lon ?? 24.7536,
    ),
  );
});
dailyRouter.get('/weather/nature', async (req, res) => {
  const { city: id } = z
      .object({ city: z.string().max(100).optional() })
      .strict()
      .parse(req.query),
    prefs = !id && req.user ? await getPreferences(req.user.id) : null;
  const city = await db.city.findUnique({ where: { id: id ?? prefs?.city.id ?? 'tallinn' } });
  if (!city) throw new AppError(404, 'CITY_NOT_FOUND', 'Unknown city.');
  res.json(await nature(city));
});
dailyRouter.get('/calendar/holidays', async (req, res) => {
  const query = z
    .object({
      year: z.coerce.number().int().min(1900).max(2200).optional(),
      language: z.enum(['et', 'en']).optional(),
    })
    .strict()
    .parse(req.query);
  const preferences = !query.language && req.user ? await getPreferences(req.user.id) : null;
  res.json(publicHolidays(query.year, query.language ?? preferences?.language ?? 'et'));
});
