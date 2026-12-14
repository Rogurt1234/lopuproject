import { describe, expect, it } from 'vitest';
import type { AgendaItem } from '../api/calendars';
import { groupAgenda } from './AgendaList';

const item = (id: string, from: string, to: string, allDay = false): AgendaItem => ({
  id,
  calendarIds: ['c1'],
  title: id,
  description: null,
  from,
  to,
  allDay,
  location: null,
  url: null,
});

describe('agenda grouping', () => {
  it('puts all-day events first, then by start, per Tallinn day; a running event from yesterday counts as today', () => {
    const groups = groupAgenda(
      [
        item('lunch', '2026-12-09T10:00:00Z', '2026-12-09T11:00:00Z'),
        item('trip', '2026-12-08T22:00:00Z', '2026-12-10T22:00:00Z', true),
        item('dentist', '2026-12-09T07:30:00Z', '2026-12-09T08:00:00Z'),
        item('night shift', '2026-12-08T19:00:00Z', '2026-12-09T05:00:00Z'),
        item('tomorrow', '2026-12-10T08:00:00Z', '2026-12-10T09:00:00Z'),
      ],
      '2026-12-09',
    );
    expect(groups.map((group) => [group.day, group.items.map((entry) => entry.id)])).toEqual([
      ['2026-12-09', ['trip', 'night shift', 'dentist', 'lunch']],
      ['2026-12-10', ['tomorrow']],
    ]);
  });
});
