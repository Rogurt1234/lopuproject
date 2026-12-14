/** A round step for about `count` intervals over `range` (1, 2 or 5 times a power of ten). */
export function niceStep(range: number, count: number): number {
  const raw = range / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw || 1));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

/** Round axis ticks that include 0 and cover [min, max]. */
export function axisTicks(min: number, max: number, count = 4): number[] {
  const step = niceStep(Math.max(max, 0) - Math.min(min, 0) || 1, count);
  const low = Math.floor(Math.min(min, 0) / step) * step;
  const high = Math.ceil(Math.max(max, 0) / step) * step;
  const ticks: number[] = [];
  for (let value = low; value <= high + step / 2; value += step) ticks.push(Math.round(value * 1e6) / 1e6);
  return ticks;
}

const tallinnParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tallinn', weekday: 'short', hour: 'numeric', hourCycle: 'h23' });

/**
 * The night network rate in Estonia: 22–07 in winter (standard) time, which is 23–08 in summer time, and all weekend.
 * Fixed in standard time (UTC+2), so it is computed from UTC; the weekend from the Tallinn date.
 */
export function isNightTariff(time: number): boolean {
  const parts = tallinnParts.formatToParts(new Date(time));
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  if (weekday === 'Sat' || weekday === 'Sun') return true;
  const standardHour = (new Date(time).getUTCHours() + 2) % 24;
  return standardHour >= 22 || standardHour < 7;
}

