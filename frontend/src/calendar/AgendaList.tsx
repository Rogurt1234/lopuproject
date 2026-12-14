import type { AgendaData, AgendaItem } from '../api/calendars';
import { useMinute } from '../clock/ticker';
import { tallinnDateKey } from '../i18n/format';
import { useI18n } from '../i18n/I18nProvider';

const SOON_MS = 15 * 60_000;

type Variant = 'page' | 'wall';

/** Items by Tallinn day, all-day events first, then by start time. */
export function groupAgenda(items: AgendaItem[], today: string): { day: string; items: AgendaItem[] }[] {
  const days = new Map<string, AgendaItem[]>();
  for (const item of items) {
    const day = tallinnDateKey(new Date(item.from));
    // An event that began before today and is still running belongs to today.
    const key = day < today ? today : day;
    days.set(key, [...(days.get(key) ?? []), item]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({
      day,
      items: [...list].sort((a, b) => (a.allDay === b.allDay ? Date.parse(a.from) - Date.parse(b.from) : a.allDay ? -1 : 1)),
    }));
}

/**
 * Today and tomorrow from the calendars the reader (or the screen) may see: all-day events on top, one colour per
 * calendar (its owner's), the running event highlighted, a quiet amber marker on one that starts within 15 minutes.
 * A calendar that cannot be read shows its own empty state; the list itself never breaks.
 */
export function AgendaList({ agenda, variant = 'page', limit }: { agenda: AgendaData | null; variant?: Variant; limit?: number }) {
  const { t, fmt } = useI18n();
  const a = t.agenda;
  const now = useMinute();
  const today = tallinnDateKey(new Date(now));
  const wall = variant === 'wall';
  const text = wall ? 'text-2xl' : 'text-base';
  if (!agenda || (!agenda.available && agenda.items.length === 0)) {
    return <p className={`${wall ? 'text-xl' : 'text-sm'} py-2 text-muted`}>{a.unavailable}</p>;
  }
  const groups = groupAgenda(agenda.items, today).filter((group) => group.day >= today);
  const todays = groups.find((group) => group.day === today);
  const colour = (item: AgendaItem) => agenda.calendars.find((calendar) => item.calendarIds.includes(calendar.id))?.color ?? 'currentColor';
  const owner = (item: AgendaItem) => agenda.calendars.find((calendar) => item.calendarIds.includes(calendar.id))?.ownerName ?? null;
  let shown = 0;
  return (
    <div className={wall ? 'space-y-4' : 'space-y-3'}>
      {!todays && <p className={`${wall ? 'text-xl' : 'text-sm'} text-muted`}>{a.emptyToday}</p>}
      {groups.map((group) => {
        const items = limit === undefined ? group.items : group.items.slice(0, Math.max(0, limit - shown));
        shown += items.length;
        if (items.length === 0) return null;
        return (
          <section key={group.day} aria-label={group.day === today ? a.today : a.tomorrow}>
            <h3 className={`${wall ? 'text-lg' : 'text-xs'} mb-1 font-medium text-muted`}>{group.day === today ? a.today : group.day > today ? a.tomorrow : fmt.calendarDate(group.day)}</h3>
            <ul className="divide-y divide-rule">
              {items.map((item) => {
                const from = Date.parse(item.from);
                const running = !item.allDay && from <= now && now < Date.parse(item.to);
                const soon = !item.allDay && from > now && from - now <= SOON_MS;
                const person = owner(item);
                return (
                  <li
                    key={item.id}
                    className={`grid items-baseline gap-3 ${wall ? 'grid-cols-[1rem_6.5rem_minmax(0,1fr)] py-2' : 'grid-cols-[0.625rem_3.5rem_minmax(0,1fr)] py-1.5'} ${text} ${running ? 'font-semibold' : ''}`}
                  >
                    <span aria-hidden="true" className={`${wall ? 'size-3' : 'size-2.5'} self-center rounded-full`} style={{ background: colour(item) }} />
                    <span className="flex items-baseline gap-1.5 tabular-nums text-muted">
                      {soon && <span aria-hidden="true" className="size-2 self-center rounded-full bg-soon" />}
                      {item.allDay ? a.allDay : fmt.time(item.from)}
                    </span>
                    <span className="min-w-0 truncate">
                      {item.title}
                      {running && <span className="font-normal text-muted"> · {a.now}</span>}
                      {soon && <span className="sr-only"> · {a.soon}</span>}
                      {person && <span className={`${wall ? 'text-lg' : 'text-sm'} font-normal text-muted`}> · {person}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
