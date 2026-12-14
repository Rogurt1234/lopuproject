import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import {
  forecastSchema,
  forecastAccuracySchema,
  forecastSummarySchema,
  forecastBestDaysSchema,
  forecastSettingsSchema,
  forecastSettingsResponse,
  forecastAdminSchema,
} from './forecast-types.js';
export const forecastDays = z.coerce.number().int().min(1).max(7).default(7);
export const forecastHours = z.coerce
  .number()
  .min(0.25)
  .max(24)
  .refine((v) => Number.isInteger(v * 4))
  .default(3);
export const forecastEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/electricity/forecast',
    query: o({ days: forecastDays.optional() }),
    response: forecastSchema,
  },
  { method: 'get', path: '/electricity/forecast/accuracy', response: forecastAccuracySchema },
  {
    method: 'get',
    path: '/electricity/forecast/summary',
    query: o({ language: z.enum(['et', 'en']).optional(), days: forecastDays.optional() }),
    response: forecastSummarySchema,
  },
  {
    method: 'get',
    path: '/electricity/forecast/best-days',
    query: o({
      hours: forecastHours.optional(),
      kwh: z.coerce.number().positive().max(1000).optional(),
    }),
    response: forecastBestDaysSchema,
  },
  { method: 'get', path: '/me/forecast-settings', auth: true, response: forecastSettingsResponse },
  {
    method: 'put',
    path: '/me/forecast-settings',
    auth: true,
    body: forecastSettingsSchema.partial(),
    response: forecastSettingsResponse,
  },
  {
    method: 'get',
    path: '/admin/forecast',
    auth: true,
    admin: true,
    response: forecastAdminSchema,
  },
];
