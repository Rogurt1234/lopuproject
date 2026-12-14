import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as t, geometrySchema } from './v4-types.js';
import {
  componentSchema,
  networkSchema,
  energySettingsSchema,
  breakdownSchema,
} from './energy-types.js';
export const componentInput = componentSchema
  .omit({ id: true })
  .extend({ supersedePrevious: z.boolean().default(false) });
export const networkInput = networkSchema
  .omit({ id: true })
  .extend({ supersedePrevious: z.boolean().default(false) });
export const monthlySchema = o({
  month: z.string(),
  consumptionKwh: z.number(),
  estimated: z.literal(true),
  assumptions: z.array(z.string()),
  spotReference: o({ from: t, to: t, avgSpotCentsKwh: z.number(), observedSlots: z.number() }),
  breakdownEur: breakdownSchema,
  networkFixedExVatEur: z.number(),
  networkFixedVatEur: z.number(),
  totalEur: z.number(),
  updatedAt: t,
  stale: z.boolean(),
});
export const v5Endpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/chokepoints',
    response: o({
      chokepoints: z.array(
        o({
          id: z.string(),
          name_et: z.string(),
          name_en: z.string(),
          geometry: geometrySchema,
          currentVesselCount: z.number(),
          average7d: z.number().nullable(),
          observedHours: z.number(),
          complete7d: z.boolean(),
          updatedAt: t,
        }),
      ),
      available: z.boolean(),
      updatedAt: t,
      stale: z.boolean(),
    }),
  },
  { method: 'get', path: '/me/energy-settings', auth: true, response: energySettingsSchema },
  {
    method: 'put',
    path: '/me/energy-settings',
    auth: true,
    body: energySettingsSchema.partial(),
    response: energySettingsSchema,
  },
  {
    method: 'get',
    path: '/electricity/tariffs',
    query: o({ at: t.optional() }),
    response: o({
      components: z.array(componentSchema),
      networks: z.array(networkSchema),
      updatedAt: t,
      stale: z.literal(false),
    }),
  },
  {
    method: 'post',
    path: '/admin/tariffs/components',
    auth: true,
    admin: true,
    status: 201,
    body: componentInput,
    response: o({ component: componentSchema }),
  },
  {
    method: 'post',
    path: '/admin/tariffs/network',
    auth: true,
    admin: true,
    status: 201,
    body: networkInput,
    response: o({ tariff: networkSchema }),
  },
  {
    method: 'get',
    path: '/electricity/monthly-estimate',
    query: o({
      month: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional(),
    }),
    response: monthlySchema,
  },
];
