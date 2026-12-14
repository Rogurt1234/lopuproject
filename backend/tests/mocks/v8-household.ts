import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { sealIntegration } from '../../src/services/integration-crypto.js';
import { credentialScope } from '../../src/services/calendars/credentials.js';
import { calendarConnectionSchema } from '../../src/api/calendar-types.js';
import { reminderScheduleSchema } from '../../src/api/household-types.js';
import raw from './data/v8-household.json' with { type: 'json' };
export const householdFixtureDocument = raw;
export function mockCalendarEvents(from: Date, to: Date, timezone: string) {
  if (config.NODE_ENV !== 'test') throw new Error('Calendar fixtures require explicit mock mode.');
  const event = raw.responses.agenda.items[0]!,
    start = DateTime.fromJSDate(from)
      .setZone(timezone)
      .set({ hour: 16, minute: 0, second: 0, millisecond: 0 });
  return {
    events:
      +start < +to
        ? [
            {
              uid: event.id,
              externalId: event.id,
              title: event.title,
              description: event.description,
              from: start.toUTC().toISO()!,
              to: start.plus({ hours: 1 }).toUTC().toISO()!,
              dateFrom: null,
              dateTo: null,
              allDay: event.allDay,
              location: event.location,
              url: event.url,
            },
          ]
        : [],
    truncated: false,
  };
}
export async function loadHouseholdFixtures() {
  if (config.NODE_ENV !== 'test') return;
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } }),
    now = new Date(),
    group = raw.responses.household.household,
    member = await db.user.upsert({
      where: { email: 'juri@hommik.example' },
      create: {
        id: 'fixture-family-member',
        email: 'juri@hommik.example',
        displayName: 'Jüri',
        passwordHash: owner.passwordHash,
        emailVerified: true,
      },
      update: {},
    });
  await db.household.upsert({
    where: { id: group.id },
    create: { id: group.id, name: group.name, ownerId: owner.id, origin: 'fixture' },
    update: {},
  });
  for (const userId of [owner.id, member.id])
    await db.householdMember.upsert({
      where: { householdId_userId: { householdId: group.id, userId } },
      create: { householdId: group.id, userId },
      update: {},
    });
  const device = await db.device.findUnique({ where: { id: 'fixture-wall-display' } });
  if (device?.ownerId === owner.id)
    await db.householdDevice.upsert({
      where: { deviceId: device.id },
      create: { deviceId: device.id, userId: owner.id, householdId: group.id },
      update: {},
    });
  const list = raw.responses.list.list;
  await db.sharedList.upsert({
    where: { id: list.id },
    create: {
      id: list.id,
      name: list.name,
      kind: list.kind,
      householdId: group.id,
      authorId: owner.id,
    },
    update: {},
  });
  for (const item of list.items)
    await db.sharedItem.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        listId: list.id,
        text: item.text,
        quantity: item.quantity,
        done: item.done,
        authorId: owner.id,
      },
      update: {},
    });
  const note = raw.responses.note.note;
  await db.householdNote.upsert({
    where: { id: note.id },
    create: {
      id: note.id,
      householdId: group.id,
      text: note.text,
      pinned: note.pinned,
      authorId: owner.id,
    },
    update: {},
  });
  const reminder = raw.responses.reminder.reminder,
    schedule = reminderScheduleSchema.parse({
      ...reminder.schedule,
      startDate: DateTime.now().setZone(reminder.schedule.timezone).toISODate(),
    });
  await db.householdReminder.upsert({
    where: { id: reminder.id },
    create: {
      id: reminder.id,
      householdId: group.id,
      title: reminder.title,
      schedule,
      authorId: owner.id,
      nextAt: DateTime.now()
        .setZone(schedule.timezone)
        .plus({ days: 1 })
        .startOf('day')
        .set({ hour: 8 })
        .toJSDate(),
    },
    update: {},
  });
  const notice = raw.responses.space.notices[0]!;
  await db.householdNotice.upsert({
    where: { id: notice.id },
    create: {
      id: notice.id,
      householdId: group.id,
      reminderId: reminder.id,
      title: notice.title,
      scheduledFor: now,
      late: false,
    },
    update: {},
  });
  for (const input of raw.responses.connections.connections) {
    const row = calendarConnectionSchema.parse(input),
      id = row.id,
      secret =
        row.kind === 'ics'
          ? { type: 'ics', url: 'https://calendar.example.org/fixture.ics' }
          : {
              type: 'oauth',
              accessToken: 'fixture-calendar-access-token',
              refreshToken: 'fixture-calendar-refresh-token',
              expiresAt: new Date(Date.now() + 3600000).toISOString(),
              scopes: ['https://www.googleapis.com/auth/calendar.events.readonly'],
            };
    await db.calendarConnection.upsert({
      where: { id },
      create: {
        id,
        userId: owner.id,
        kind: row.kind,
        name: row.name,
        color: row.color,
        sourceHost: row.sourceHost,
        householdId: row.householdId,
        displayOnDevices: row.displayOnDevices,
        secret: sealIntegration(secret, credentialScope({ userId: owner.id, id })),
        connected: true,
        lastSuccessAt: now,
        origin: 'fixture',
      },
      update: {},
    });
  }
  const parcel = raw.responses.parcel.parcel;
  await db.parcelBookmark.upsert({
    where: { id: parcel.id },
    create: {
      id: parcel.id,
      userId: owner.id,
      householdId: group.id,
      carrier: parcel.carrier,
      label: parcel.label,
      codeHash: createHash('sha256').update(parcel.trackingCode).digest('hex'),
      secret: sealIntegration(
        { trackingCode: parcel.trackingCode },
        'parcel:' + owner.id + ':' + parcel.id,
      ),
      origin: 'fixture',
    },
    update: {},
  });
  const invite = raw.responses.invite.invite;
  await db.householdInvite.upsert({
    where: { id: invite.id },
    create: {
      id: invite.id,
      householdId: group.id,
      inviterId: owner.id,
      email: member.email,
      tokenHash: createHash('sha256').update('a'.repeat(64)).digest('hex'),
      deliverySecret: '',
      sentAt: now,
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
    update: {},
  });
}
