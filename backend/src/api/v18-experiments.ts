import type { Endpoint } from './schemas.js';
import { z } from 'zod';
import { deviceGenerationHeaderSchema } from './device-generation.js';
import * as s from './experiment-types.js';
export const experimentEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/admin/experiments',
    auth: true,
    admin: true,
    query: s.experimentListQuery,
    response: s.experimentList,
  },
  {
    method: 'post',
    path: '/admin/experiments',
    auth: true,
    admin: true,
    body: s.experimentInput,
    response: s.experimentEnvelope,
    status: 201,
  },
  {
    method: 'patch',
    path: '/admin/experiments/:id',
    auth: true,
    admin: true,
    body: s.experimentPatch,
    response: s.experimentEnvelope,
  },
  {
    method: 'get',
    path: '/admin/experiments/:id/results',
    auth: true,
    admin: true,
    query: s.experimentRangeQuery,
    response: s.experimentResults,
  },
  { method: 'get', path: '/me/experiments', auth: true, response: s.experimentAssignments },
  {
    method: 'post',
    path: '/me/experiments/:id/events',
    auth: true,
    body: s.experimentEvent,
    response: s.experimentReceipt,
    status: 202,
  },
  {
    method: 'get',
    path: '/devices/:id/experiments',
    response: s.experimentAssignments.extend({ generation: z.number().int().nonnegative() }),
  },
  {
    method: 'post',
    path: '/devices/:id/experiments/:experimentId/events',
    headers: deviceGenerationHeaderSchema,
    body: s.experimentEvent,
    response: s.experimentReceipt,
    status: 202,
  },
];
