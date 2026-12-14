import type { Endpoint } from './schemas.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
import * as s from './release-types.js';
export const releaseEndpoints: Endpoint[] = [
  { method: 'get', path: '/releases', query: s.releaseQuery, response: s.releaseList },
  {
    method: 'post',
    path: '/admin/releases',
    auth: true,
    admin: true,
    body: s.releaseInput,
    response: s.releaseCreated,
    status: 201,
  },
  {
    method: 'get',
    path: '/devices/:id/releases',
    query: s.deviceReleaseQuery,
    response: s.deviceReleaseNotes,
  },
  {
    method: 'post',
    path: '/devices/:id/releases/:releaseId/seen',
    headers: deviceGenerationHeaderSchema,
    body: s.releaseSeenInput,
    status: 204,
  },
];
