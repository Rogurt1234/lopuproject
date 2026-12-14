import type { Endpoint } from './schemas.js';
import {
  clientErrorInputSchema,
  clientErrorHeadersSchema,
  clientErrorAcceptedSchema,
  clientErrorPageSchema,
  clientErrorQuerySchema,
} from './client-error-types.js';
export const clientErrorEndpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/client-errors',
    body: clientErrorInputSchema,
    headers: clientErrorHeadersSchema,
    status: 202,
    response: clientErrorAcceptedSchema,
  },
  {
    method: 'get',
    path: '/admin/client-errors',
    auth: true,
    admin: true,
    query: clientErrorQuerySchema,
    response: clientErrorPageSchema,
  },
];
