import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import {
  homeMeta,
  homeIntegrationSchema as integration,
  homeEntitySchema as entity,
  homeActionSchema as action,
  haInputSchema,
  shellyInputSchema,
  homeControlSchema,
  indoorSchema,
  automationInputSchema,
  automationPatchSchema,
  automationRuleSchema as rule,
  automationScheduleSchema,
  overrideSchema,
  automationActionSchema,
  savingsSchema,
  deviceHomeSchema,
  homeCommandSchema,
  homeCommandResultSchema,
} from './home-types.js';
const s = z.string(),
  meta = homeMeta,
  actionResult = o({ action, ...meta }),
  connection = o({ integration, action, ...meta }),
  rules = o({ rule, ...meta });
const account = (e: Endpoint): Endpoint => ({ ...e, auth: true });
const device = (e: Endpoint): Endpoint => e;
export const homeEndpoints: Endpoint[] = [
  ...[
    {
      method: 'get',
      path: '/me/integrations',
      response: o({ integrations: z.array(integration), ...meta }),
    },
    {
      method: 'get',
      path: '/me/integrations/homeassistant',
      response: o({
        integration: integration.nullable(),
        available: z.boolean(),
        reason: s.nullable(),
        ...meta,
      }),
    },
    {
      method: 'put',
      path: '/me/integrations/homeassistant',
      body: haInputSchema,
      response: connection,
    },
    { method: 'delete', path: '/me/integrations/homeassistant', status: 204 },
    {
      method: 'get',
      path: '/me/integrations/homeassistant/entities',
      response: o({
        items: z.array(entity),
        truncated: z.boolean(),
        available: z.boolean(),
        ...meta,
      }),
    },
    {
      method: 'post',
      path: '/me/integrations/homeassistant/services',
      body: homeControlSchema,
      status: 202,
      response: actionResult,
    },
    { method: 'get', path: '/me/integrations/indoor', response: indoorSchema },
    {
      method: 'get',
      path: '/me/integrations/shelly',
      response: o({ integrations: z.array(integration), ...meta }),
    },
    {
      method: 'post',
      path: '/me/integrations/shelly',
      body: shellyInputSchema,
      status: 201,
      response: connection,
    },
    {
      method: 'post',
      path: '/me/integrations/shelly/discover',
      body: o({ deviceId: s.min(1).max(150) }),
      status: 202,
      response: actionResult,
    },
    {
      method: 'get',
      path: '/me/integrations/shelly/:id',
      response: o({ integration, items: z.array(entity), ...meta }),
    },
    { method: 'delete', path: '/me/integrations/shelly/:id', status: 204 },
    {
      method: 'post',
      path: '/me/integrations/shelly/:id/switch',
      body: homeControlSchema,
      status: 202,
      response: actionResult,
    },
    { method: 'get', path: '/me/integrations/actions/:id', response: actionResult },
    { method: 'get', path: '/me/automations', response: o({ rules: z.array(rule), ...meta }) },
    {
      method: 'post',
      path: '/me/automations',
      body: automationInputSchema,
      status: 201,
      response: rules,
    },
    {
      method: 'get',
      path: '/me/automations/savings',
      query: o({ month: s.regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional() }),
      response: savingsSchema,
    },
    { method: 'get', path: '/me/automations/:id', response: rules },
    { method: 'patch', path: '/me/automations/:id', body: automationPatchSchema, response: rules },
    { method: 'delete', path: '/me/automations/:id', status: 204 },
    {
      method: 'get',
      path: '/me/automations/:id/schedule',
      query: o({ date: z.iso.date().optional() }),
      response: automationScheduleSchema,
    },
    { method: 'post', path: '/me/automations/:id/override', body: overrideSchema, response: rules },
    {
      method: 'get',
      path: '/me/automations/:id/actions',
      query: o({
        cursor: s.max(200).optional(),
        limit: z.coerce.number().int().min(1).max(100).default(20),
      }),
      response: o({ items: z.array(automationActionSchema), nextCursor: s.nullable(), ...meta }),
    },
  ].map((e) => account(e as Endpoint)),
  ...[
    { method: 'get', path: '/devices/:id/home', response: deviceHomeSchema },
    {
      method: 'post',
      path: '/devices/:id/home/actions',
      body: o({ ...homeControlSchema.shape, integrationId: s.min(1).max(150) }),
      status: 202,
      response: actionResult,
    },
    {
      method: 'post',
      path: '/devices/:id/automations/:ruleId/override',
      body: overrideSchema,
      response: rules,
    },
    {
      method: 'post',
      path: '/devices/:id/home-commands/claim',
      body: o({}),
      response: o({ commands: z.array(homeCommandSchema), ...meta }),
    },
    {
      method: 'post',
      path: '/devices/:id/home-commands/:commandId/result',
      body: homeCommandResultSchema,
      status: 204,
    },
  ].map((e) => device(e as Endpoint)),
];
