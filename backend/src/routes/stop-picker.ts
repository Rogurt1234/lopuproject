import { Router } from 'express';
import {
  geoQuery,
  orderedFavourites,
  reverseGeoQuery,
  stopViewportQuery,
} from '../api/stop-picker.js';
import { stopIdSchema } from '../validation.js';
import { requireUser } from '../middleware/auth.js';
import { requestUiLocale } from '../lib/ui-locale.js';
import { reverseAddress } from '../services/inads.js';
import {
  getOrderedStops,
  loadStopDetails,
  saveOrderedStops,
  searchGeo,
  viewportStops,
} from '../services/stop-picker.js';

export const stopPickerRouter = Router({ caseSensitive: true });

stopPickerRouter.get('/geo/search', requireUser, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await searchGeo(geoQuery.parse(req.query).q));
});
stopPickerRouter.get('/geo/reverse', requireUser, async (req, res) => {
  const { lat, lon } = reverseGeoQuery.parse(req.query);
  res.set('Cache-Control', 'no-store');
  res.json(await reverseAddress(lat, lon));
});
stopPickerRouter.get('/transport/stops/viewport', async (req, res) => {
  const { bbox, zoom } = stopViewportQuery.parse(req.query);
  res.json(await viewportStops(bbox, zoom));
});
stopPickerRouter.get('/transport/stops/:id', async (req, res) => {
  const id = stopIdSchema.parse(req.params.id);
  const language = requestUiLocale(req, res);
  res.set('Cache-Control', 'no-store');
  res.json(await loadStopDetails(id, req.user?.id, language === 'en' ? 'en' : 'et'));
});
stopPickerRouter.get('/me/transport/favourites', requireUser, async (req, res) => {
  res.json(await getOrderedStops(req.user!.id));
});
stopPickerRouter.put('/me/transport/favourites', requireUser, async (req, res) => {
  res.json(await saveOrderedStops(req.user!.id, orderedFavourites.parse(req.body)));
});
