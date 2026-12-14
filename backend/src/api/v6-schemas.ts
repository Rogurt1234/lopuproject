import { z } from 'zod';
import { sectionSchema } from './availability.js';
import { additionalExportSchema } from './privacy-types.js';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as t, layerSchema, bboxSchema } from './v4-types.js';
import {
  userSchema,
  onboardingStateSchema,
  preferencesDocumentSchema,
  preferencesPatchSchema,
  stepSchema,
} from './preferences-types.js';
import { articleSchema } from './article.js';
import { componentSchema, networkSchema, finalSlotSchema } from './energy-types.js';
import { strongPassword } from '../services/account-security.js';
import { panelSchema, citySchema } from '../validation.js';
const meta = { updatedAt: t, stale: z.boolean() },
  s = z.string(),
  json = z.unknown(),
  finish = o({
    preferences: preferencesDocumentSchema,
    onboarding: onboardingStateSchema,
    redirectTo: z.literal('/'),
  });
export const presetSchema = o({
  id: s,
  name_et: s,
  name_en: s,
  bbox: bboxSchema,
  zoom: z.number(),
});
export const v6Endpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/catalog/i18n',
    query: o({ language: z.enum(['et', 'en']).optional() }),
    response: o({ language: z.enum(['et', 'en']), messages: z.record(s, s), ...meta }),
  },
  {
    method: 'post',
    path: '/auth/verify-email',
    body: o({ token: s }),
    response: o({ user: userSchema, verified: z.literal(true) }),
  },
  ...['/auth/resend-verification', '/auth/forgot'].map((path) => ({
    method: 'post' as const,
    path,
    status: 202,
    body: o({ email: z.email().max(254) }),
    response: o({ accepted: z.literal(true) }),
  })),
  {
    method: 'post',
    path: '/auth/reset',
    body: o({ token: s, password: strongPassword }),
    response: o({ reset: z.literal(true) }),
  },
  { method: 'get', path: '/onboarding', response: onboardingStateSchema },
  {
    method: 'put',
    path: '/onboarding/steps/:stepId',
    body: o({ data: preferencesPatchSchema }),
    response: o({
      preferences: preferencesDocumentSchema,
      onboarding: onboardingStateSchema,
      nextStep: stepSchema.nullable(),
    }),
  },
  { method: 'post', path: '/onboarding/complete', body: o({}).optional(), response: finish },
  { method: 'post', path: '/onboarding/skip', body: o({}).optional(), response: finish },
  {
    method: 'post',
    path: '/onboarding/preview',
    body: o({ preferences: preferencesPatchSchema }),
    response: o({
      sections: o({
        news: sectionSchema,
        weather: sectionSchema,
        electricity: sectionSchema,
        markets: sectionSchema,
        currency: sectionSchema,
      }),
      news: o({ items: z.array(articleSchema), available: z.boolean() }),
      weather: json.nullable(),
      currency: o({
        base: z.literal('EUR'),
        date: s,
        rates: z.array(o({ code: s, rate: z.number(), changePct: z.number() })),
      }).nullable(),
      electricity: finalSlotSchema.nullable(),
      markets: json.nullable(),
      enabled: z.array(panelSchema),
      ...meta,
      cacheOnly: z.literal(true),
    }),
  },
  {
    method: 'get',
    path: '/catalog/features',
    response: o({
      sections: z.record(panelSchema, sectionSchema),
      features: z.array(
        o({
          id: panelSchema,
          name_et: s,
          name_en: s,
          description_et: s,
          description_en: s,
          requirements: z.array(s),
          sample: json.nullable(),
        }),
      ),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/catalog/news',
    response: o({
      categories: z.array(o({ id: s, name_et: s, name_en: s })),
      sources: z.array(
        o({
          id: s,
          name: s,
          region: z.enum(['ee', 'world']),
          language: s.regex(/^[a-z]{2,3}$/),
          initials: s,
          logoUrl: s.nullable(),
          articlesPerDay: z.number(),
        }),
      ),
      suggestedMutedTopics: z.array(o({ keyword: s, count: z.number() })),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/catalog/markets/presets',
    response: o({
      presets: z.array(o({ id: s, name_et: s, name_en: s, symbols: z.array(s) })),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/catalog/energy',
    response: o({
      operators: z.array(
        o({
          id: s,
          name: s,
          billHint_et: s,
          billHint_en: s,
          packages: z.array(networkSchema),
        }),
      ),
      components: z.array(componentSchema),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/catalog/map',
    response: o({ layers: z.array(layerSchema), presets: z.array(presetSchema), ...meta }),
  },
  {
    method: 'get',
    path: '/cities/nearest',
    query: o({
      lat: z.coerce.number().min(-90).max(90),
      lon: z.coerce.number().min(-180).max(180),
      language: z.enum(['et', 'en']).optional(),
    }),
    response: o({ city: citySchema, timezone: s, distanceKm: z.number(), ...meta }),
  },
  {
    method: 'get',
    path: '/me/export',
    auth: true,
    response: o({
      exportedAt: t,
      additionalData: additionalExportSchema,
      user: userSchema,
      preferences: preferencesDocumentSchema,
      savedArticles: z.array(articleSchema),
      history: z.array(json),
      holdings: z.array(json),
      alerts: z.array(json),
      notifications: z.array(json),
      engagement: z.array(json),
      devices: z.array(json),
    }),
  },
  {
    method: 'delete',
    path: '/me',
    auth: true,
    status: 204,
    body: o({ password: s.min(1).max(1024) }),
  },
  { method: 'get', path: '/presets', response: o({ presets: z.array(presetSchema), ...meta }) },
];
