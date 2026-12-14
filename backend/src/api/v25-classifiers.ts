import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import {
  classifierStatus,
  classifierHistory,
  classifierHistoryQuery,
  classifierRetrain,
} from './classifier-types.js';
import { adminJobRequestSchema, adminMeta } from './admin-types.js';
export const classifierEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/admin/classifiers/status',
    auth: true,
    admin: true,
    response: classifierStatus,
  },
  {
    method: 'get',
    path: '/admin/classifiers/accuracy',
    auth: true,
    admin: true,
    query: classifierHistoryQuery,
    response: classifierHistory,
  },
  {
    method: 'post',
    path: '/admin/classifiers/retrain',
    auth: true,
    admin: true,
    body: classifierRetrain,
    response: z.object({ request: adminJobRequestSchema, ...adminMeta }).strict(),
    status: 202,
  },
];
