import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
import {
  analyticsSettingsSchema,
  analyticsBatchSchema,
  analyticsReceiptSchema,
  analyticsQuerySchema,
  analyticsTrendsSchema,
} from './analytics-types.js';
export const analyticsEndpoints: Endpoint[] = [
  { method: 'get', path: '/me/analytics-settings', auth: true, response: analyticsSettingsSchema },
  {
    method: 'put',
    path: '/me/analytics-settings',
    auth: true,
    body: o({ enabled: z.boolean() }),
    response: analyticsSettingsSchema,
  },
  {
    method: 'get',
    path: '/devices/:id/analytics-settings',
    response: analyticsSettingsSchema.extend({ generation: z.number().int().nonnegative() }),
  },
  {
    method: 'post',
    path: '/analytics/events',
    body: analyticsBatchSchema,
    status: 202,
    response: analyticsReceiptSchema,
  },
  {
    method: 'post',
    path: '/devices/:id/analytics/events',
    headers: deviceGenerationHeaderSchema,
    body: analyticsBatchSchema,
    status: 202,
    response: analyticsReceiptSchema,
  },
  {
    method: 'get',
    path: '/admin/analytics',
    auth: true,
    admin: true,
    query: analyticsQuerySchema,
    response: analyticsTrendsSchema,
  },
];
