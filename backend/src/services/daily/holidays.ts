import { calendarNow } from '../../lib/time.js';
import { holidaysForYear } from '../calendar.js';
export function publicHolidays(year = calendarNow().year, language: 'et' | 'en' = 'et') {
  return {
    year,
    holidays: holidaysForYear(year).map((row) => {
      return {
        date: row.date,
        name: language === 'et' ? row.name : row.nameEn,
        name_et: row.name,
        name_en: row.nameEn,
      };
    }),
    sourceUrl: 'https://www.riigiteataja.ee/akt/P%C3%9CTS',
    updatedAt: new Date().toISOString(),
    stale: false as const,
  };
}
