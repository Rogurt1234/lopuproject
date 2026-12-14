import { z } from 'zod';
import { DateTime } from 'luxon';
import { agendaItem, wallEvent } from './calendars/agenda.js';
import { parseIcs } from './calendars/ics.js';
import { credentialScope } from './calendars/credentials.js';
import { publicFetch } from '../lib/public-url.js';
import { AppError } from '../lib/errors.js';
import { calendarSourceEventSchema } from '../api/calendar-types.js';
import { draftCalendarInput } from '../api/registration-drafts.js';
import {
  openIntegration,
  sealIntegration,
  integrationEncryptionAvailable,
} from './integration-crypto.js';
import type { Prisma } from '@prisma/client';

const storedCalendar = draftCalendarInput.extend({
  events: z.array(calendarSourceEventSchema).max(1000),
  fetchedAt: z.iso.datetime(),
});
type Calendar = z.infer<typeof storedCalendar>;
const scope = (id: string) => 'onboarding-draft:' + id + ':calendar';

export async function fetchDraftCalendar(input: z.infer<typeof draftCalendarInput>) {
  if (!integrationEncryptionAvailable())
    throw new AppError(503, 'ENCRYPTION_NOT_CONFIGURED', 'Configure private integrations first.');
  const url = new URL(input.url.replace(/^webcal:/i, 'https:'));
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new AppError(400, 'INVALID_CALENDAR_URL', 'Use a public HTTPS calendar destination.');
  const now = DateTime.now().setZone('Europe/Tallinn');
  const from = now.startOf('day').minus({ days: 1 });
  const to = now.startOf('day').plus({ days: 61 });
  let text: string;
  const response = await publicFetch(url.href, {
    maxBytes: 5000000,
    timeoutMs: 10000,
    headers: { Accept: 'text/calendar' },
  }).catch(() => null);
  if (!response?.ok)
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'The calendar link could not be fetched.',
    );
  text = await response.text();
  const { events } = await parseIcs(text, from.toJSDate(), to.toJSDate(), 'Europe/Tallinn');
  return storedCalendar.parse({ ...input, url: url.href, events, fetchedAt: now.toUTC().toISO() });
}

export function writeDraftCalendar(id: string, value: Calendar) {
  return sealIntegration(value, scope(id));
}

export function readDraftCalendar(id: string, secret: string | null) {
  return secret ? storedCalendar.parse(openIntegration(secret, scope(id))) : null;
}

export function calendarPreview(
  calendar: Calendar | null,
  id: string,
  language: 'et' | 'en',
  wall: boolean,
) {
  if (!calendar) return [];
  return calendar.events
    .flatMap((source) => {
      const visible = wall ? wallEvent(source, calendar.wallPrivacy, language) : source;
      return visible ? [agendaItem(visible, id, 'Europe/Tallinn')] : [];
    })
    .filter((item) => Date.parse(item.to) > Date.now())
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 5);
}

export async function promoteDraftCalendar(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
  secret: string | null,
) {
  const calendar = readDraftCalendar(id, secret);
  if (!calendar) return;
  const fetchedAt = new Date(calendar.fetchedAt);
  await tx.calendarConnection.create({
    data: {
      id,
      userId,
      kind: 'ics',
      name: calendar.name,
      color: '#4b678c',
      sourceHost: new URL(calendar.url).hostname,
      secret: sealIntegration({ type: 'ics', url: calendar.url }, credentialScope({ userId, id })),
      origin: 'real',
      lastSuccessAt: fetchedAt,
      connected: true,
      displayOnDevices: true,
      wallPrivacy: calendar.wallPrivacy,
      events: {
        createMany: {
          skipDuplicates: true,
          data: calendar.events.map((event) => ({
            externalId: event.externalId,
            startsAt: new Date(event.from),
            endsAt: new Date(event.to),
            payload: event,
          })),
        },
      },
    },
  });
}
