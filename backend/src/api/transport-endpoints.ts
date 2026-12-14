import type { Endpoint } from './schemas.js';
import { z } from 'zod';
import { stopIdSchema } from '../validation.js';
import {
  nearbyStopsQuerySchema,
  nearbyStopsSchema,
  transportVehiclesQuerySchema,
  transportVehiclesSchema,
  lineParamsSchema,
  transportShapeSchema,
  favouriteStopUpdateSchema,
  favouriteStopResponseSchema,
} from './transport-types.js';

export const transportEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/transport/stops/nearby',
    query: nearbyStopsQuerySchema,
    response: nearbyStopsSchema,
  },
  {
    method: 'get',
    path: '/transport/vehicles',
    query: transportVehiclesQuerySchema,
    response: transportVehiclesSchema,
  },
  {
    method: 'get',
    path: '/transport/lines/:id/shape',
    params: lineParamsSchema,
    response: transportShapeSchema,
  },
  {
    method: 'put',
    path: '/me/stops/:stopId',
    auth: true,
    params: z.strictObject({ stopId: stopIdSchema }),
    body: favouriteStopUpdateSchema,
    response: favouriteStopResponseSchema,
  },
];
