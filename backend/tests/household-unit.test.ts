import { it, expect } from 'vitest';
import { householdEndpoints } from '../src/api/v8-household.js';
import {
  householdStreamSchemas,
  reminderScheduleSchema,
  type ReminderSchedule,
} from '../src/api/household-types.js';
import { householdFixtureDocument } from '../tests/mocks/v8-household.js';
import { nextReminderAt } from '../src/services/households/recurrence.js';
const base: ReminderSchedule = {
  startDate: '2026-01-01',
  time: '08:00',
  timezone: 'Europe/Tallinn',
  repeat: 'daily',
  weekdays: [],
  monthDay: null,
};
it('provides a strictly valid fixture for all 42 household and calendar endpoints and four streams', () => {
  const fixtures = householdFixtureDocument.endpointFixtures as Record<string, string>,
    responses = householdFixtureDocument.responses as Record<string, unknown>;
  expect(householdEndpoints).toHaveLength(42);
  expect(Object.keys(fixtures)).toHaveLength(householdEndpoints.length);
  for (const endpoint of householdEndpoints) {
    const key = endpoint.method.toUpperCase() + ' ' + endpoint.path;
    expect(fixtures[key], key).toBeTruthy();
    if (endpoint.response)
      expect(endpoint.response.safeParse(responses[fixtures[key]!]), key).toMatchObject({
        success: true,
      });
    else expect(responses[fixtures[key]!]).toBeNull();
  }
  for (const [key, name] of Object.entries(householdFixtureDocument.streamFixtures))
    expect(
      householdStreamSchemas[key as keyof typeof householdStreamSchemas].safeParse(responses[name]),
      key,
    ).toMatchObject({ success: true });
});
it('moves spring gaps forward and uses the first autumn occurrence once', () => {
  const spring = { ...base, time: '03:30' };
  expect(nextReminderAt(spring, new Date('2026-03-29T00:00:00Z'))?.toISOString()).toBe(
    '2026-03-29T01:30:00.000Z',
  );
  const first = nextReminderAt(spring, new Date('2026-10-25T00:00:00Z'))!;
  expect(first.toISOString()).toBe('2026-10-25T00:30:00.000Z');
  expect(nextReminderAt(spring, first)?.toISOString()).toBe('2026-10-26T01:30:00.000Z');
});
it('skips months without monthDay and respects ISO weekdays and start dates', () => {
  expect(
    nextReminderAt(
      { ...base, repeat: 'monthly', monthDay: 31 },
      new Date('2026-01-31T23:00:00Z'),
    )?.toISOString(),
  ).toBe('2026-03-31T05:00:00.000Z');
  expect(
    nextReminderAt(
      { ...base, repeat: 'weekly', weekdays: [1, 5] },
      new Date('2026-12-01T00:00:00Z'),
    )?.toISOString(),
  ).toBe('2026-12-04T06:00:00.000Z');
  expect(
    nextReminderAt(
      { ...base, startDate: '2027-01-01' },
      new Date('2026-12-01T00:00:00Z'),
    )?.toISOString(),
  ).toBe('2027-01-01T06:00:00.000Z');
});
it('expires one-time reminders and rejects incompatible schedule fields', () => {
  expect(nextReminderAt({ ...base, repeat: 'once' }, new Date('2026-12-01T00:00:00Z'))).toBeNull();
  expect(reminderScheduleSchema.safeParse({ ...base, weekdays: [1] }).success).toBe(false);
  expect(reminderScheduleSchema.safeParse({ ...base, repeat: 'monthly' }).success).toBe(false);
  expect(reminderScheduleSchema.safeParse({ ...base, startDate: '2026-02-30' }).success).toBe(
    false,
  );
});
