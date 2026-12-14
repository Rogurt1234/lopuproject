import type { Endpoint } from './schemas.js';
import * as s from './email-types.js';
export const emailEndpoints: Endpoint[] = [
  { method: 'get', path: '/me/email-settings', auth: true, response: s.emailSettingsSchema },
  {
    method: 'put',
    path: '/me/email-settings',
    auth: true,
    body: s.emailSettingsPatchSchema,
    response: s.emailSettingsSchema,
  },
  {
    method: 'get',
    path: '/email/unsubscribe',
    query: s.emailUnsubscribeQuerySchema,
    response: s.emailUnsubscribePreviewSchema,
  },
  {
    method: 'post',
    path: '/email/unsubscribe',
    query: s.emailUnsubscribeQuerySchema,
    body: s.emailUnsubscribeBodySchema,
    response: s.emailUnsubscribeReceiptSchema,
  },
  {
    method: 'post',
    path: '/email/bounces',
    headers: s.emailBounceHeadersSchema,
    body: s.emailBounceSchema,
    status: 202,
    response: s.emailBounceReceiptSchema,
  },
  {
    method: 'get',
    path: '/admin/email/deliveries',
    auth: true,
    admin: true,
    query: s.emailDeliveriesQuerySchema,
    response: s.emailDeliveriesSchema,
  },
  {
    method: 'get',
    path: '/admin/email/suppressions',
    auth: true,
    admin: true,
    query: s.emailSuppressionsQuerySchema,
    response: s.emailSuppressionsSchema,
  },
  { method: 'delete', path: '/admin/email/suppressions/:id', auth: true, admin: true, status: 204 },
];
