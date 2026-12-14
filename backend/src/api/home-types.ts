import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
const s = z.string(),
  n = z.number(),
  nn = n.nullable();
export const homeMeta = { updatedAt: t, stale: z.boolean() };
export const homeIntegrationSchema = o({
  id: s,
  kind: z.enum(['homeassistant', 'shelly']),
  name: s,
  transport: z.enum(['public', 'agent']),
  url: s,
  deviceId: s.nullable(),
  connected: z.boolean(),
  automationReady: z.boolean(),
  indoorTemperatureEntityId: s.nullable(),
  indoorHumidityEntityId: s.nullable(),
  lastSuccessAt: t.nullable(),
  lastError: s.nullable(),
  createdAt: t,
  updatedAt: t,
});
export const homeEntitySchema = o({
  integrationId: s,
  id: s.max(150),
  name: s.max(80),
  domain: z.enum(['light', 'switch', 'climate', 'sensor']),
  state: s.max(100),
  unit: s.max(40).nullable(),
  deviceClass: s.max(80).nullable(),
  temperatureC: nn,
  targetC: nn,
  minC: nn,
  maxC: nn,
  humidityPct: nn,
  powerW: nn,
  energyKwh: nn,
  available: z.boolean(),
  ...homeMeta,
});
export type HomeEntity = z.infer<typeof homeEntitySchema>;
export const discoveredHomeSchema = o({
  name: s.max(100),
  url: z.url().max(2048),
  model: s.nullable(),
  mac: s.nullable(),
  gen: nn,
});
export const homeResultSchema = z.discriminatedUnion('kind', [
  o({
    kind: z.literal('refresh'),
    entities: z.array(homeEntitySchema).max(100),
    truncated: z.boolean(),
    automationReady: z.boolean(),
  }),
  o({ kind: z.literal('discovery'), devices: z.array(discoveredHomeSchema).max(50) }),
  o({ kind: z.literal('service'), entity: homeEntitySchema }),
]);
export const homeActionSchema = o({
  id: s,
  integrationId: s.nullable(),
  entityId: s.nullable(),
  kind: z.enum(['refresh', 'switch', 'temperature', 'discover']),
  status: z.enum(['queued', 'running', 'succeeded', 'failed', 'expired']),
  createdAt: t,
  finishedAt: t.nullable(),
  error: s.nullable(),
  result: homeResultSchema.nullable(),
});
export const indoorSchema = o({
  temperatureC: nn,
  humidityPct: nn,
  available: z.boolean(),
  sensors: z.array(
    o({
      integrationId: s,
      entityId: s,
      kind: z.enum(['temperature', 'humidity']),
      available: z.boolean(),
    }),
  ),
  ...homeMeta,
});
export const homeControlSchema = o({
  requestId: z.uuid(),
  entityId: s.min(1).max(150),
  action: z.enum(['on', 'off', 'toggle', 'temperature']),
  temperatureC: n.min(5).max(35).optional(),
}).superRefine((v, c) => {
  if (v.action === 'temperature' && v.temperatureC === undefined)
    c.addIssue({ code: 'custom', message: 'temperatureC is required' });
  if (v.action !== 'temperature' && v.temperatureC !== undefined)
    c.addIssue({ code: 'custom', message: 'temperatureC requires a temperature action' });
});
export const haInputSchema = o({
  url: z.url().max(2048),
  name: s.trim().min(1).max(80).optional(),
  token: s.min(16).max(4096).optional(),
  transport: z.enum(['public', 'agent']).default('public'),
  deviceId: s.min(1).max(150).nullable().optional(),
  indoorTemperatureEntityId: s.max(150).nullable().optional(),
  indoorHumidityEntityId: s.max(150).nullable().optional(),
});
export const shellyInputSchema = o({
  deviceId: s.min(1).max(150),
  url: z.url().max(2048),
  name: s.trim().min(1).max(80),
  password: s.max(256).optional(),
});
export const automationKind = z.enum(['cheapest_hours', 'charge', 'price_limit']);
const hhmm = s.regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const automationParamsSchema = o({
  planning: z.enum(['daily', 'deadline']).default('daily'),
  deadline: t.nullable().default(null),
  allowForecast: z.boolean().default(false),
  powerEntityId: s.max(150).nullable().default(null),
  energyEntityId: s.max(150).nullable().default(null),
  hours: n
    .min(0.25)
    .max(24)
    .refine((v) => Number.isInteger(v * 4))
    .nullable()
    .default(null),
  targetKwh: n.positive().max(1000).nullable().default(null),
  powerKw: n.positive().max(100).nullable().default(null),
  windowFrom: hhmm.default('00:00'),
  windowTo: hhmm.default('00:00'),
  priceLimitCentsKwh: n.min(-1000).max(10000).nullable().default(null),
  minOnMinutesPerDay: n.int().min(0).max(1440).default(0),
  maxRuntimeMinutes: n.int().min(15).max(1440).default(120),
});
export const automationInputSchema = o({
  integrationId: s.min(1).max(150),
  entityId: s.min(1).max(150),
  name: s.trim().min(1).max(80),
  kind: automationKind,
  enabled: z.boolean().default(true),
  params: automationParamsSchema,
}).superRefine((v, c) => {
  if (v.params.planning === 'deadline' && (v.kind === 'price_limit' || v.params.deadline === null))
    c.addIssue({
      code: 'custom',
      path: ['params', 'deadline'],
      message: 'A charging or duration task needs a deadline.',
    });
  if (v.params.planning === 'daily' && v.params.deadline !== null)
    c.addIssue({
      code: 'custom',
      path: ['params', 'deadline'],
      message: 'Only deadline tasks accept a deadline.',
    });
  if (v.kind === 'cheapest_hours' && v.params.hours === null)
    c.addIssue({ code: 'custom', path: ['params', 'hours'], message: 'A duration is required' });
  if (v.kind === 'charge' && (v.params.targetKwh === null || v.params.powerKw === null))
    c.addIssue({
      code: 'custom',
      path: ['params'],
      message: 'Charging requires targetKwh and powerKw',
    });
  if (v.kind === 'price_limit' && v.params.priceLimitCentsKwh === null)
    c.addIssue({
      code: 'custom',
      path: ['params', 'priceLimitCentsKwh'],
      message: 'A price threshold is required',
    });
  if (v.kind !== 'price_limit' && v.params.priceLimitCentsKwh !== null)
    c.addIssue({
      code: 'custom',
      path: ['params', 'priceLimitCentsKwh'],
      message: 'Use a price_limit rule for a price threshold',
    });
});
const p = automationParamsSchema.shape;
export const automationPatchSchema = o({
  integrationId: s.min(1).max(150).optional(),
  entityId: s.min(1).max(150).optional(),
  name: s.trim().min(1).max(80).optional(),
  kind: automationKind.optional(),
  enabled: z.boolean().optional(),
  params: o({
    planning: p.planning.removeDefault().optional(),
    deadline: p.deadline.removeDefault().optional(),
    allowForecast: p.allowForecast.removeDefault().optional(),
    hours: p.hours.removeDefault().optional(),
    targetKwh: p.targetKwh.removeDefault().optional(),
    powerKw: p.powerKw.removeDefault().optional(),
    powerEntityId: p.powerEntityId.removeDefault().optional(),
    energyEntityId: p.energyEntityId.removeDefault().optional(),
    windowFrom: p.windowFrom.removeDefault().optional(),
    windowTo: p.windowTo.removeDefault().optional(),
    priceLimitCentsKwh: p.priceLimitCentsKwh.removeDefault().optional(),
    minOnMinutesPerDay: p.minOnMinutesPerDay.removeDefault().optional(),
    maxRuntimeMinutes: p.maxRuntimeMinutes.removeDefault().optional(),
  }).optional(),
});
export const overrideSchema = o({ mode: z.enum(['auto', 'on', 'off']), until: t.optional() });
export const automationRuleSchema = o({
  id: s,
  integrationId: s,
  entityId: s,
  name: s,
  kind: automationKind,
  enabled: z.boolean(),
  params: automationParamsSchema,
  override: o({ mode: z.enum(['auto', 'on', 'off']), until: t.nullable() }),
  createdAt: t,
  updatedAt: t,
});
export type AutomationParams = z.infer<typeof automationParamsSchema>;
export const automationScheduleSchema = o({
  basis: z.enum(['official', 'forecast', 'mixed', 'unavailable']).default('official'),
  tentative: z.boolean().default(false),
  deadline: t.nullable().default(null),
  modelVersion: s.nullable().default(null),
  ruleId: s,
  date: z.iso.date(),
  timezone: s,
  status: z.enum(['planned', 'partial', 'unavailable']),
  reason: s.nullable(),
  intervals: z.array(
    o({
      from: t,
      to: t,
      avgFinalCentsKwh: n,
      kwh: nn,
      costEur: nn,
      reason: z.enum(['cheapest', 'minimum_runtime']),
    }),
  ),
  expectedKwh: nn,
  totalCostEur: nn,
  uniformCostEur: nn,
  expectedSavingsEur: nn,
  ...homeMeta,
});
export type AutomationSchedule = z.infer<typeof automationScheduleSchema>;
export const automationActionSchema = o({
  id: s,
  ruleId: s,
  on: z.boolean(),
  plannedAt: t,
  expiresAt: t,
  status: z.enum(['queued', 'running', 'succeeded', 'failed', 'expired', 'cancelled']),
  attempts: n.int(),
  finishedAt: t.nullable(),
  error: s.nullable(),
});
export const savingsSchema = o({
  month: s.regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  rules: z.array(
    o({
      ruleId: s,
      name: s,
      measuredKwh: nn,
      shiftedKwh: nn,
      actualCostEur: nn,
      uniformCostEur: nn,
      savingsEur: nn,
      measurement: z.enum(['meter', 'power-integration', 'unavailable']),
      coverageMinutes: n,
      projectedSavingsEur: nn,
    }),
  ),
  ...homeMeta,
});
export const homeCommandSchema = o({
  id: s,
  claimToken: z.uuid(),
  generation: n.int(),
  integrationId: s.nullable(),
  kind: z.enum(['homeassistant', 'shelly', 'discover']),
  operation: z.enum(['refresh', 'switch', 'temperature', 'discover']),
  url: s.nullable(),
  secret: s.nullable(),
  entityId: s.nullable(),
  on: z.boolean().nullable(),
  temperatureC: nn,
  maxRuntimeSeconds: nn,
  preferred: z.array(s.max(150)).max(100),
  expiresAt: t,
  serverTime: t,
});
export const homeObservationSchema = z.discriminatedUnion('kind', [
  o({
    kind: z.literal('ha'),
    states: z
      .array(
        o({
          entity_id: s.max(150),
          state: s.max(100),
          attributes: z
            .record(s.max(40), z.union([s.max(200), n, z.boolean(), z.null()]))
            .refine((v) =>
              Object.keys(v).every((k) =>
                [
                  'friendly_name',
                  'unit_of_measurement',
                  'device_class',
                  'temperature_unit',
                  'current_temperature',
                  'temperature',
                  'min_temp',
                  'max_temp',
                  'current_humidity',
                ].includes(k),
              ),
            ),
        }),
      )
      .max(100),
    temperatureUnit: s.max(10),
    automationReady: z.boolean(),
    truncated: z.boolean(),
  }),
  o({
    kind: z.literal('shelly'),
    status: z.record(s.max(40), z.unknown()).refine((v) => Object.keys(v).length <= 32),
  }),
  o({ kind: z.literal('discovery'), devices: z.array(discoveredHomeSchema).max(50) }),
]);
export const homeCommandResultSchema = o({
  claimToken: z.uuid(),
  success: z.boolean(),
  observation: homeObservationSchema.optional(),
  errorCode: s.regex(/^[A-Z_]{1,60}$/).optional(),
}).superRefine((v, c) => {
  if (v.success && !v.observation)
    c.addIssue({ code: 'custom', message: 'Successful commands require observed data' });
});
export const deviceHomeSchema = o({
  integrations: z.array(homeIntegrationSchema),
  entities: z.array(homeEntitySchema),
  automations: z.array(automationRuleSchema),
  indoor: indoorSchema,
  ...homeMeta,
});
export const homeStreamSchemas = {
  'device.home.updated': o({ integrationId: s, entities: z.array(homeEntitySchema), ...homeMeta }),
  'home.updated': o({ integrationId: s, entities: z.array(homeEntitySchema), ...homeMeta }),
  'automation.updated': o({ ruleId: s, reason: s, ...homeMeta }),
};
