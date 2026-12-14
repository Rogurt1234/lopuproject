import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as time } from './v4-types.js';
import {
  agendaEventSchema,
  calendarConnectionSchema,
  calendarIcsInput,
  calendarPatch,
  calendarSettingsSchema,
} from './calendar-types.js';

const meta = { updatedAt: time, stale: z.boolean() };
const connection = o({ connection: calendarConnectionSchema, ...meta });
const authorization = o({
  authorizationUrl: z.url(),
  stateExpiresAt: time,
  ...meta,
});
const visible = { displayOnDevices: z.boolean().default(true) };
export const connectCalendarInput = z.discriminatedUnion('source', [
  o({ ...calendarIcsInput.shape, ...visible, source: z.literal('ics') }),
  o({ ...calendarSettingsSchema.shape, ...visible, source: z.literal('google') }),
]);
export const managedCalendarEndpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/me/calendars',
    auth: true,
    status: 201,
    body: connectCalendarInput,
    response: z.discriminatedUnion('kind', [
      connection.extend({ kind: z.literal('connected') }),
      authorization.extend({ kind: z.literal('authorization') }),
    ]),
  },
  { method: 'get', path: '/me/calendars/:id', auth: true, response: connection },
  {
    method: 'patch',
    path: '/me/calendars/:id',
    auth: true,
    body: calendarPatch,
    response: connection,
  },
  { method: 'delete', path: '/me/calendars/:id', auth: true, status: 204 },
  {
    method: 'post',
    path: '/me/calendars/:id/test',
    auth: true,
    body: o({}),
    response: o({ items: z.array(agendaEventSchema).max(5), available: z.boolean(), ...meta }),
  },
  {
    method: 'get',
    path: '/me/agenda/next',
    auth: true,
    response: o({
      event: agendaEventSchema.nullable(),
      startsWithin15Minutes: z.boolean(),
      ...meta,
    }),
  },
  {
    method: 'get',
    path: '/me/calendars/oauth/google/callback',
    auth: true,
    status: 302,
    query: z.object({
      code: z.string().min(1).max(4096).optional(),
      state: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      error: z.string().min(1).max(200).optional(),
    }),
  },
];
