import { Router } from 'express';
import {
  nearbyStopsQuerySchema,
  transportVehiclesQuerySchema,
  lineParamsSchema,
} from '../api/transport-types.js';
import { nearbyStops, transportVehicles, transportShape } from '../services/transport-live.js';
export const transportRouter = Router({ caseSensitive: true });
transportRouter.get('/transport/stops/nearby', async (req, res) => {
  res.json(await nearbyStops(nearbyStopsQuerySchema.parse(req.query)));
});
transportRouter.get('/transport/vehicles', async (req, res) => {
  const { lines } = transportVehiclesQuerySchema.parse(req.query);
  res.json(await transportVehicles(lines?.split(',').map((value) => value.trim())));
});
transportRouter.get('/transport/lines/:id/shape', async (req, res) => {
  res.json(await transportShape(lineParamsSchema.parse(req.params).id));
});
