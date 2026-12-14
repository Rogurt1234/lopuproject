import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import { adminMeta } from './admin-types.js';
import { z } from 'zod';
import {
  qualitySummarySchema,
  qualityQuerySchema,
  qualityAlertsQuery,
  qualityAlertSchema,
} from './quality-types.js';

export const qualityEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/admin/data-quality',
    auth: true,
    admin: true,
    query: qualityQuerySchema,
    response: qualitySummarySchema,
  },
  {
    method: 'get',
    path: '/admin/data-quality/alerts',
    auth: true,
    admin: true,
    query: qualityAlertsQuery,
    response: o({
      alerts: z.array(qualityAlertSchema),
      nextCursor: z.string().nullable(),
      ...adminMeta,
    }),
  },
  {
    method: 'post',
    path: '/admin/data-quality/alerts/:id/ack',
    auth: true,
    admin: true,
    body: o({}),
    response: o({ alert: qualityAlertSchema, ...adminMeta }),
  },
];
