export const TIME_ZONE = 'Europe/Tallinn';

export type Formatters = ReturnType<typeof createFormatters>;

export function tallinnDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function tallinnHour(date: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(date),
  );
}

export function createFormatters(locale: string) {
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const longDate = new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const shortDate = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, day: 'numeric', month: 'short' });
  const fullDate = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
  const weekdayShort = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, weekday: 'short' });
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const numberCache = new Map<string, Intl.NumberFormat>();
  const numberFormat = (min: number, max: number, sign: boolean) => {
    const key = `${min}:${max}:${sign}`;
    let format = numberCache.get(key);
    if (!format) {
      format = new Intl.NumberFormat(locale, {
        minimumFractionDigits: min,
        maximumFractionDigits: max,
        signDisplay: sign ? 'exceptZero' : 'auto',
      });
      numberCache.set(key, format);
    }
    return format;
  };

  return {
    time: (iso: string | Date) => time.format(new Date(iso)),
    longDate: (date: Date) => longDate.format(date),
    /** Calendar date YYYY-MM-DD shown as "29. nov"; noon UTC keeps it on the same Tallinn day. */
    calendarDate: (dateKey: string) => shortDate.format(new Date(`${dateKey}T12:00:00Z`)),
    fullDate: (dateKey: string) => fullDate.format(new Date(`${dateKey}T12:00:00Z`)),
    weekday: (dateKey: string) => weekdayShort.format(new Date(`${dateKey}T12:00:00Z`)),
    /** Time only when the moment falls on today in Tallinn, otherwise date and time. */
    stamp: (iso: string) => {
      const date = new Date(iso);
      return tallinnDateKey(date) === tallinnDateKey()
        ? time.format(date)
        : `${shortDate.format(date)} ${time.format(date)}`;
    },
    number: (value: number, digits = 0, maxDigits = digits) =>
      numberFormat(digits, maxDigits, false).format(value),
    signed: (value: number, digits = 2) => numberFormat(digits, digits, true).format(value),
    compact: (value: number) => compact.format(value),
    // Rounded first, so -0.2 reads 0°, never -0°.
    temp: (value: number) => `${numberFormat(0, 0, false).format(Math.round(value) || 0)}°`,
  };
}
