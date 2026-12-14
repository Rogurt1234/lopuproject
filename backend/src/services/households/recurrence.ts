import { DateTime } from 'luxon';
import { reminderScheduleSchema, type ReminderSchedule } from '../../api/household-types.js';
/** Strictly after an instant. Local gaps shift forward; ambiguous local times fire once, at the earlier instant. */
export function nextReminderAt(input: ReminderSchedule, after: Date): Date | null {
  const schedule = reminderScheduleSchema.parse(input),
    zone = schedule.timezone,
    start = DateTime.fromISO(schedule.startDate, { zone }).startOf('day'),
    localAfter = DateTime.fromJSDate(after, { zone }).startOf('day'),
    [hour, minute] = schedule.time.split(':').map(Number);
  let date = start > localAfter ? start : localAfter;
  if (schedule.repeat === 'once') date = start;
  for (let day = 0; day < 370; day++, date = date.plus({ days: 1 })) {
    if (schedule.repeat === 'weekly' && !schedule.weekdays.includes(date.weekday)) continue;
    if (schedule.repeat === 'monthly' && date.day !== schedule.monthDay) continue;
    const instant = DateTime.fromObject(
      { year: date.year, month: date.month, day: date.day, hour, minute },
      { zone },
    )
      .getPossibleOffsets()
      .sort((a, b) => +a - +b)[0]!;
    if (+instant > +after) return instant.toJSDate();
    if (schedule.repeat === 'once') return null;
  }
  return null;
}
