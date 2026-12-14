import { DateTime } from 'luxon';

const schedules = {
  ecb: {
    weekday: 4,
    meetings: [
      [1, -1],
      [3, 2],
      [4, -1],
      [6, 2],
      [7, -1],
      [9, 2],
      [10, -1],
      [12, 3],
    ],
    ratePct: 2.5,
  },
  fed: {
    weekday: 3,
    meetings: [
      [1, -1],
      [3, 3],
      [5, 1],
      [6, 3],
      [7, -1],
      [9, 3],
      [10, -1],
      [12, 2],
    ],
    ratePct: 4,
  },
  boe: {
    weekday: 4,
    meetings: [
      [2, 1],
      [3, 3],
      [5, 2],
      [6, 3],
      [8, 1],
      [9, 3],
      [11, 1],
      [12, 2],
    ],
    ratePct: 4.25,
  },
} as const;

export function mockBankDecision(id: keyof typeof schedules, asOf: Date) {
  const { weekday, meetings, ratePct } = schedules[id];
  const today = DateTime.fromJSDate(asOf, { zone: 'UTC' }).startOf('day');
  const dates = [today.year - 1, today.year, today.year + 1].flatMap((year) =>
    meetings.map(([month, week]) => {
      const start = DateTime.utc(year, month);
      if (week === -1) {
        const end = start.endOf('month').startOf('day');
        return end.minus({ days: (end.weekday - weekday + 7) % 7 });
      }
      return start.plus({ days: ((weekday - start.weekday + 7) % 7) + (week - 1) * 7 });
    }),
  );
  return {
    rates: [
      {
        id: 'policy',
        name: 'Policy rate',
        ratePct,
        from: dates
          .filter((date, index) => index % 2 === 0 && +date < +today)
          .at(-1)!
          .toISODate(),
      },
    ],
    nextMeeting: dates.find((date) => +date >= +today)!.toISODate(),
  };
}
