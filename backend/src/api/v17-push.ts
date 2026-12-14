import type { Endpoint } from './schemas.js';
import {
  pushSettingsSchema,
  pushSettingsPatchSchema,
  pushSubscriptionsSchema,
} from './push-types.js';
export const pushEndpoints: Endpoint[] = [
  { method: 'get', path: '/me/push-settings', auth: true, response: pushSettingsSchema },
  {
    method: 'put',
    path: '/me/push-settings',
    auth: true,
    body: pushSettingsPatchSchema,
    response: pushSettingsSchema,
  },
  { method: 'get', path: '/me/push-subscriptions', auth: true, response: pushSubscriptionsSchema },
];
