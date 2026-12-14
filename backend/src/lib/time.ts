import { DateTime, IANAZone } from 'luxon';
import { z } from 'zod';
import { requestContext } from './request-context.js';
import { randomUUID } from 'node:crypto';
export const ZONE = 'Europe/Tallinn';
export const timezoneSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z][A-Za-z0-9_+./-]*$/, 'Use a named IANA timezone')
  .refine(IANAZone.isValidZone, 'Use an IANA timezone');
export function calendarZone() {
  return requestContext.getStore()?.calendar?.timezone ?? ZONE;
}
export function calendarNow() {
  return DateTime.now().setZone(calendarZone());
}
export function withCalendarZone<T>(timezone: string, work: () => T): T {
  const context = requestContext.getStore() ?? { requestId: randomUUID() };
  return requestContext.run({ ...context, calendar: { ...context.calendar, timezone } }, work);
}
export function dayRange(day: 'today' | 'tomorrow', now: DateTime = calendarNow()) {
  const start = now
    .setZone(calendarZone())
    .startOf('day')
    .plus({ days: day === 'tomorrow' ? 1 : 0 });
  return { start: start.toJSDate(), end: start.plus({ days: 1 }).toJSDate() };
}
export function localDate(now: DateTime = calendarNow()) {
  return now.setZone(calendarZone()).toISODate()!;
}
