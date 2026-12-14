import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { ZONE, localDate } from '../lib/time.js';
import type { Language } from '../lib/localization.js';
export function easterSunday(year: number) {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    month = Math.floor((h + l - 7 * m + 114) / 31),
    day = ((h + l - 7 * m + 114) % 31) + 1;
  return DateTime.fromObject({ year, month, day }, { zone: ZONE });
}
export function holidaysForYear(year: number) {
  const fixed: [number, number, string, string][] = [
    [1, 1, 'Uusaasta', 'New Year’s Day'],
    [2, 24, 'Iseseisvuspäev', 'Independence Day'],
    [5, 1, 'Kevadpüha', 'Spring Day'],
    [6, 23, 'Võidupüha', 'Victory Day'],
    [6, 24, 'Jaanipäev', 'Midsummer Day'],
    [8, 20, 'Taasiseseisvumispäev', 'Day of Restoration of Independence'],
    [12, 24, 'Jõululaupäev', 'Christmas Eve'],
    [12, 25, 'Esimene jõulupüha', 'Christmas Day'],
    [12, 26, 'Teine jõulupüha', 'Boxing Day'],
  ];
  const easter = easterSunday(year);
  return [
    ...fixed.map(([month, day, name, nameEn]) => ({
      date: DateTime.fromObject({ year, month, day }).toISODate()!,
      name,
      nameEn,
    })),
    { date: easter.minus({ days: 2 }).toISODate()!, name: 'Suur reede', nameEn: 'Good Friday' },
    { date: easter.toISODate()!, name: 'Ülestõusmispühade 1. püha', nameEn: 'Easter Sunday' },
    {
      date: easter.plus({ days: 49 }).toISODate()!,
      name: 'Nelipühade 1. püha',
      nameEn: 'Pentecost',
    },
  ].sort((a, b) => a.date.localeCompare(b.date));
}
export async function seedHolidays(year: number) {
  for (const item of holidaysForYear(year))
    await db.holiday.upsert({ where: { date: item.date }, create: item, update: item });
}
export async function calendarToday(date = localDate(), language: Language = 'et') {
  const year = Number(date.slice(0, 4));
  await seedHolidays(year);
  await seedHolidays(year + 1);
  const [, month, day] = date.split('-').map(Number),
    nameday = await db.nameDay.findUnique({ where: { month_day: { month: month!, day: day! } } });
  const holidays = await db.holiday.findMany({ where: { date } }),
    nextHoliday = await db.holiday.findFirstOrThrow({
      where: { date: { gte: date } },
      orderBy: { date: 'asc' },
    });
  const localize = (holiday: typeof nextHoliday) => ({
    ...holiday,
    name: language === 'en' ? holiday.nameEn : holiday.name,
  });
  return {
    date,
    names: nameday?.names ?? [],
    holidays: holidays.map(localize),
    nextHoliday: localize(nextHoliday),
    daysUntilNextHoliday: Math.round(
      DateTime.fromISO(nextHoliday.date, { zone: ZONE }).diff(
        DateTime.fromISO(date, { zone: ZONE }),
        'days',
      ).days,
    ),
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}
