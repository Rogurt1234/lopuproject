import { DateTime } from 'luxon';
import { ZONE } from './time.js';

const dayMs = 86400000;
const transitions = new Map<string, number | null>();

function nextDstTransition(now: DateTime) {
  const start = now.toMillis();
  const key = now.zoneName + ':' + Math.floor(start / dayMs) + ':' + now.isInDST;
  const cached = transitions.get(key);
  if (cached !== undefined) return cached;
  let low = start;
  let result: number | null = null;
  for (let day = 1; day <= 400 && !now.isOffsetFixed; day++) {
    let high = start + day * dayMs;
    if (DateTime.fromMillis(high, { zone: now.zone }).isInDST === now.isInDST) {
      low = high;
      continue;
    }
    while (high - low > 1) {
      const mid = Math.floor((high + low) / 2);
      if (DateTime.fromMillis(mid, { zone: now.zone }).isInDST === now.isInDST) low = mid;
      else high = mid;
    }
    result = high;
    break;
  }
  if (transitions.size >= 128) transitions.delete(transitions.keys().next().value!);
  transitions.set(key, result);
  return result;
}

export function timeAt(unixMs: number, timezone: string = ZONE) {
  const current = DateTime.fromMillis(unixMs, { zone: timezone });
  const next = nextDstTransition(current);
  return {
    serverTime: new Date(unixMs).toISOString(),
    unixMs,
    timezone,
    utcOffsetMinutes: current.offset,
    isDst: current.isInDST,
    nextDstChange: next === null ? null : new Date(next).toISOString(),
  };
}

export function civilClock(current: DateTime) {
  return {
    date: current.toISODate()!,
    dateEt: current.setLocale('et').toLocaleString(DateTime.DATE_HUGE),
    isoWeek: current.weekNumber,
    isoWeekYear: current.weekYear,
  };
}

export function clockCorrection(offset: number | null | undefined) {
  return typeof offset === 'number' && Number.isSafeInteger(offset) && Math.abs(offset) > 30000
    ? -offset
    : null;
}
