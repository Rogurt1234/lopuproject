import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { timezoneSchema, ZONE } from '../lib/time.js';
import { strict as o, timestamp as time } from './v4-types.js';

export const timeQuery = o({ timezone: timezoneSchema.default(ZONE) });
export const serverTimeResponse = o({
  serverTime: time,
  unixMs: z.number().int().safe(),
  timezone: timezoneSchema,
  utcOffsetMinutes: z.number().int(),
  isDst: z.boolean(),
  nextDstChange: time.nullable(),
});
export const clockSettings = o({
  style: z.enum(['splitflap', 'digital', 'analog']),
  showSeconds: z.boolean(),
  showWeekNumber: z.boolean(),
  showDate: z.boolean(),
  hourFormat: z.enum(['24h', '12h']),
  secondaryTimezones: z
    .array(timezoneSchema)
    .max(2)
    .refine((value) => new Set(value).size === value.length),
  nightClockOnly: z.boolean(),
});
export const clockSettingsPatch = clockSettings.partial();
export const defaultClockSettings = clockSettings.parse({
  style: 'splitflap',
  showSeconds: false,
  showWeekNumber: true,
  showDate: true,
  hourFormat: '24h',
  secondaryTimezones: [],
  nightClockOnly: false,
});
export const clockContext = o({
  timezone: timezoneSchema,
  date: z.iso.date(),
  dateEt: z.string(),
  namedays: z.array(z.string()),
  isoWeek: z.number().int().min(1).max(53),
  isoWeekYear: z.number().int(),
  sunrise: time.nullable(),
  sunset: time.nullable(),
  holiday: z.string().nullable(),
  nextCalendarEvent: o({
    title: z.string(),
    from: time,
    to: time,
    status: z.enum(['upcoming', 'ongoing']),
    minutes: z.number().int().nonnegative(),
  }).nullable(),
  settings: clockSettings,
});
export const clockEndpoints: Endpoint[] = [
  { method: 'get', path: '/time', query: timeQuery, response: serverTimeResponse },
  { method: 'get', path: '/me/clock-settings', auth: true, response: clockSettings },
  {
    method: 'put',
    path: '/me/clock-settings',
    auth: true,
    body: clockSettingsPatch,
    response: clockSettings,
  },
];
