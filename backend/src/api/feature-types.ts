import { z } from 'zod';
import { strict as o } from './v4-types.js';
import { flagScopeSchema } from './admin-types.js';

export const flagReasonSchema = z.enum([
  'FEATURE_DISABLED',
  'ROLLOUT_EXCLUDED',
  'CONFIGURATION_REQUIRED',
  'LICENSE_REQUIRED',
  'UNKNOWN_FEATURE',
  'FLAGS_UNAVAILABLE',
  'ACCOUNT_DISABLED',
]);
export const featureKeySchema = z.string().regex(/^[a-z][a-z0-9.-]{0,80}$/);
export const flagDecisionSchema = o({
  key: featureKeySchema,
  enabled: z.boolean(),
  available: z.boolean(),
  reason: flagReasonSchema.nullable(),
  matchedScope: flagScopeSchema.nullable(),
  revision: z.number().int().nonnegative().nullable(),
}).refine((value) => !value.available || (value.enabled && value.reason === null));
export type FlagDecision = z.infer<typeof flagDecisionSchema>;
export type FeatureSubject = { userId?: string; deviceId?: string; orgId?: string };
