import { z } from 'zod';
import { DateTime } from 'luxon';
import { strict as o, bboxSchema, layerIdSchema, timestamp as t } from './v4-types.js';
import { energySettingsSchema } from './energy-types.js';
import {
  citySchema,
  panelSchema,
  uniqueStrings,
  preferencesSchema,
  symbolSchema,
} from '../validation.js';
const strings = uniqueStrings(z.string().trim().min(1).max(100), 100),
  time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const steps = [
  'location',
  'features',
  'news',
  'energy',
  'markets',
  'map',
  'transport',
  'notifications',
  'display',
] as const;
export const statusSchema = z.enum(['pending', 'in_progress', 'completed', 'skipped']);
export const stepSchema = z.enum(steps);
export const preferencesDocumentSchema = o({
  version: z.literal(6),
  location: o({
    cityId: z.string(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    timezone: z.string().refine((v) => DateTime.now().setZone(v).isValid, 'Invalid timezone'),
    useGeolocation: z.boolean(),
    homeAddress: z.string().trim().min(4).max(200).nullable().default(null),
    addressStorageConsent: z.boolean().default(false),
  }),
  features: o({ enabled: uniqueStrings(panelSchema, 10), hidden: uniqueStrings(panelSchema, 10) }),
  news: o({
    regionBalance: z.number().min(0).max(100),
    categories: strings,
    sources: strings,
    languages: uniqueStrings(z.enum(['et', 'en']), 3),
    mutedKeywords: strings,
    mutedSources: strings,
    mutedCategories: strings,
  }),
  energy: energySettingsSchema.extend({ paysForElectricity: z.boolean() }),
  markets: o({
    watchlist: uniqueStrings(symbolSchema, 100),
    presets: strings,
    showCrypto: z.boolean(),
    showCommodities: z.boolean(),
    baseCurrency: z.string().regex(/^[A-Z]{3}$/),
  }),
  map: o({
    layers: uniqueStrings(layerIdSchema, 11),
    regionsOfInterest: strings,
    defaultView: o({ bbox: bboxSchema, zoom: z.number().min(0).max(20) }),
  }),
  transport: o({ favouriteStops: strings }),
  notifications: o({
    emailEnabled: z.boolean().default(false),
    electricityBelowCents: z.number().min(-100).max(1000).nullable(),
    electricityAboveCents: z.number().min(-100).max(1000).nullable(),
    breakingMinImportance: z.number().min(0).max(100).nullable(),
    quietHours: o({ from: time, to: time }),
    digest: o({ enabled: z.boolean(), time, channel: z.enum(['email', 'push', 'in-app']) }),
  }),
  display: o({
    language: z.enum(['et', 'en']),
    theme: z.enum(['light', 'dark', 'system']),
    density: z.enum(['compact', 'comfortable']),
    reducedMotion: z.enum(['system', 'on', 'off']),
    narrationVoice: z.string().max(200).nullable(),
  }),
  ...preferencesSchema.shape,
  city: citySchema,
})
  .refine(
    (value) => value.location.homeAddress === null || value.location.addressStorageConsent,
    'Saving a home address requires explicit consent',
  )
  .refine(
    (v) => !v.features.enabled.some((p) => v.features.hidden.includes(p)),
    'Enabled and hidden panels overlap',
  );
export type PreferencesDocument = z.infer<typeof preferencesDocumentSchema>;
export const preferencesPatchSchema = z.record(z.string(), z.unknown());
export const userSchema = o({
  id: z.string(),
  email: z.email(),
  displayName: z.string(),
  emailVerified: z.boolean(),
  emailVerificationRequired: z.boolean().optional(),
  onboardingStatus: statusSchema,
  onboardingCompletedAt: t.nullable(),
  onboardingSkippedAt: t.nullable(),
});
export const onboardingStateSchema = o({
  status: statusSchema,
  currentStep: stepSchema.nullable(),
  completedSteps: z.array(stepSchema),
  skippedSteps: z.array(stepSchema),
  shouldPrompt: z.boolean(),
});
