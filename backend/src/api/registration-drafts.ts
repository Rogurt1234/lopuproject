import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp } from './v4-types.js';
import { citySchema, panelSchema } from '../validation.js';
import { weatherDataSchema } from '../services/weather.js';
import { articleSchema } from './article.js';
import { finalSlotSchema, energySettingsSchema } from './energy-types.js';
import { transportDeparturesSchema } from './transport-types.js';
import { agendaEventSchema } from './calendar-types.js';
import {
  geoQuery,
  geoResults,
  reverseGeoQuery,
  reverseGeoResult,
  orderedFavourites,
} from './stop-picker.js';

export const draftTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const draftIdSchema = z.uuid();
const id = o({ id: draftIdSchema });
const meta = { updatedAt: timestamp, stale: z.boolean() };
const empty = o({});
const language = z.enum(['et', 'en']);
const theme = z.enum(['light', 'dark', 'system']);
const names = z.array(z.string().trim().min(1).max(100)).max(30);
export const draftCalendarInput = o({
  url: z.url().max(4096),
  name: z.string().trim().min(1).max(80),
  wallPrivacy: z.enum(['full', 'title_only', 'busy_only', 'hidden']).default('title_only'),
});
export const draftCalendarResult = o({
  items: z.array(agendaEventSchema).max(5),
  available: z.boolean(),
  ...meta,
});
export const draftStepData = {
  location: o({
    cityId: z.string().regex(/^[a-z0-9-]{1,60}$/),
    homeAddress: z.string().trim().min(4).max(200).optional(),
    addressStorageConsent: z.boolean().optional(),
  }).refine(
    (value) => !value.homeAddress || value.addressStorageConsent === true,
    'Consent is required',
  ),
  news: o({
    sources: names,
    categories: names,
    regionBalance: z.number().min(0).max(100).optional(),
  }),
  energy: energySettingsSchema.extend({ paysForElectricity: z.boolean().optional() }),
  transport: orderedFavourites,
  display: o({ theme, language, panels: z.array(panelSchema).max(10).optional() }),
  calendar: empty,
};
export const draftStep = z.enum(['location', 'news', 'energy', 'transport', 'display', 'calendar']);
export const draftAction = z.enum(['started', 'completed', 'skipped']);
const revision = z.number().int().nonnegative();
export const draftStepChange = z.union([
  o({ action: z.enum(['started', 'skipped']) }),
  o({
    action: z.literal('completed'),
    data: z.union([
      draftStepData.location,
      draftStepData.news,
      draftStepData.energy,
      draftStepData.transport,
      draftStepData.display,
      draftStepData.calendar,
    ]),
  }),
]);
export const draftLayout = z.enum(['portrait', 'landscape']);
export const draftPreview = o({
  layout: draftLayout,
  revision,
  city: citySchema,
  theme,
  weather: weatherDataSchema.nullable(),
  electricity: finalSlotSchema.nullable(),
  departures: transportDeparturesSchema.nullable(),
  agenda: z.array(agendaEventSchema).max(5),
  news: z.array(articleSchema).max(5),
  ...meta,
});
const created = o({ draftId: draftIdSchema, draftToken: draftTokenSchema });
const next = o({
  action: z.enum(['verify_email', 'connect_display', 'complete']),
  path: z.string().nullable(),
});
const funnel = o({
  steps: z.array(
    o({
      step: draftStep,
      started: revision,
      completed: revision,
      skipped: revision,
      totalDurationMs: revision,
    }),
  ),
});

export const registrationDraftEndpoints: Endpoint[] = [
  { method: 'post', path: '/onboarding/drafts', status: 201, body: empty, response: created },
  { method: 'post', path: '/setup/draft', status: 201, body: empty, response: created },
  {
    method: 'put',
    path: '/onboarding/drafts/:id/steps/:step',
    params: id.extend({ step: draftStep }),
    body: draftStepChange,
    response: o({ step: draftStep, status: draftAction, revision, updatedAt: timestamp }),
  },
  {
    method: 'get',
    path: '/onboarding/drafts/:id/preview',
    params: id,
    query: o({ layout: draftLayout }),
    response: draftPreview,
  },
  {
    method: 'get',
    path: '/onboarding/drafts/:id/geo/search',
    params: id,
    query: geoQuery,
    response: geoResults,
  },
  {
    method: 'get',
    path: '/onboarding/drafts/:id/geo/reverse',
    params: id,
    query: reverseGeoQuery,
    response: reverseGeoResult,
  },
  {
    method: 'get',
    path: '/onboarding/drafts/:id/transport/favourites',
    params: id,
    response: orderedFavourites,
  },
  {
    method: 'put',
    path: '/onboarding/drafts/:id/transport/favourites',
    params: id,
    body: orderedFavourites,
    response: orderedFavourites,
  },
  {
    method: 'post',
    path: '/onboarding/drafts/:id/calendars/test',
    params: id,
    body: draftCalendarInput,
    response: draftCalendarResult,
  },
  { method: 'get', path: '/me/setup/next', auth: true, response: next },
  { method: 'get', path: '/admin/onboarding/funnel', admin: true, response: funnel },
];
