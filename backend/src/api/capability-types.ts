import { z } from 'zod';
import { flagDecisionSchema } from './feature-types.js';
import { resourceId } from './admin-types.js';
import { uiTextSchema } from '../lib/ui-locale.js';
import { imageStorageCapacitySchema, imageUploadLimitsSchema } from './image-types.js';

const text = z.string().min(1),
  instant = z.iso.datetime({ offset: true });
export const capabilityReasonCodeSchema = z.enum([
  'SIGN_IN_REQUIRED',
  'ADMIN_REQUIRED',
  'DEVICE_REQUIRED',
  'PAIRING_REQUIRED',
  'ORGANIZATION_REQUIRED',
  'REGION_UNSUPPORTED',
  'MISSING_KEY',
  'CONFIGURATION_REQUIRED',
  'LICENSE_REQUIRED',
  'FEATURE_DISABLED',
  'ROLLOUT_EXCLUDED',
  'FLAGS_UNAVAILABLE',
  'ACCOUNT_DISABLED',
  'CONNECTION_REQUIRED',
  'DEPENDENCY_UNAVAILABLE',
  'HARDWARE_UNKNOWN',
  'HARDWARE_NOT_DETECTED',
  'PLAN_NOT_INCLUDED',
  'NOT_IMPLEMENTED',
]);
export const capabilityRequirementsSchema = z
  .object({
    auth: z.enum(['none', 'user', 'admin', 'device', 'paired-device']),
    organization: z.boolean(),
    regions: z.array(z.string().regex(/^[A-Z]{2}$/)).nullable(),
    allOf: z.array(text),
    anyOf: z.array(text),
    connection: z.literal('home').nullable(),
    hardware: z.enum(['backlight', 'touch']).nullable(),
    clientCheck: z.literal('speechSynthesis').nullable(),
  })
  .strict();
export const capabilityReasonSchema = z
  .object({
    code: capabilityReasonCodeSchema,
    message: uiTextSchema,
    missing: z.array(text),
  })
  .strict();
export const capabilitySchema = z
  .object({
    id: text,
    name: uiTextSchema,
    localized: z.object({ name: text, reason: text.nullable() }).strict(),
    available: z.boolean(),
    reasons: z.array(capabilityReasonSchema),
    flag: flagDecisionSchema.nullable(),
    requires: capabilityRequirementsSchema,
  })
  .strict()
  .refine((value) => value.available === (value.reasons.length === 0));
export const capabilityContextSchema = z
  .object({
    kind: z.enum(['anonymous', 'user', 'device']),
    userId: text.nullable(),
    deviceId: text.nullable(),
    orgId: text.nullable(),
    region: z.string().regex(/^[A-Z]{2}$/),
    regionSource: z.enum(['default', 'request']),
    paired: z.boolean().nullable(),
    plan: z.object({ id: z.null(), status: z.literal('not_implemented') }).strict(),
    hardware: z
      .object({
        state: z.literal('unknown'),
        lastReportedAt: instant.nullable(),
        capabilities: z.null(),
      })
      .strict(),
  })
  .strict();
const rate = <Seconds extends number>(seconds: Seconds) =>
  z
    .object({
      maxRequests: z.number().int().positive(),
      windowSeconds: z.literal(seconds),
      scope: z.enum(['ip', 'user', 'device']),
    })
    .strict();
export const capabilityLimitsSchema = z
  .object({
    maxDevices: z
      .object({ state: z.literal('unlimited'), value: z.null(), unit: z.literal('devices') })
      .strict(),
    photoStorage: imageStorageCapacitySchema,
    imageUpload: imageUploadLimitsSchema,
    apiRate: rate(900),
    writeRate: rate(60),
    requestBodyBytes: z.literal(65536),
  })
  .strict();
export const capabilitiesSchema = z
  .object({
    context: capabilityContextSchema,
    items: z.array(capabilitySchema),
    nextCursor: text.nullable(),
    limits: capabilityLimitsSchema,
    updatedAt: instant,
    stale: z.boolean(),
    source: z
      .object({
        id: z.literal('hommik:capabilities'),
        type: z.literal('derived'),
        observedAt: instant.nullable(),
      })
      .strict(),
  })
  .strict();
export const capabilityQuerySchema = z
  .object({
    region: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    deviceId: resourceId.optional(),
    orgId: resourceId.optional(),
    cursor: z.string().min(1).max(512).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional().meta({ default: 50 }),
  })
  .strict();
export type Capability = z.infer<typeof capabilitySchema>;
export type CapabilityContext = z.infer<typeof capabilityContextSchema>;
export type CapabilityLimits = z.infer<typeof capabilityLimitsSchema>;
export type CapabilityReasonCode = z.infer<typeof capabilityReasonCodeSchema>;
