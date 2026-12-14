import type { WorldEvent } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { categoryLabel } from './category';

type Props = {
  events: WorldEvent[];
  selectedId: string | null;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (event: WorldEvent) => void;
  dense?: boolean;
};

/** A "värske" label is a signal only while it is rare: at most two breaking events carry it. */
const MAX_BREAKING_LABELS = 2;

/** Events by importance. Hovering or focusing a row lights its marker on the globe. */
export function EventList({ events, selectedId, hoveredId, onHover, onSelect, dense = false }: Props) {
  const { t, fmt } = useI18n();
  const labelled = new Set(
    events
      .filter((event) => event.isBreaking)
      .sort((a, b) => b.importance - a.importance)
      .slice(0, MAX_BREAKING_LABELS)
      .map((event) => event.id),
  );
  return (
    <ol className={dense ? 'grid grid-cols-1 gap-x-6 sm:grid-cols-2' : ''} onMouseLeave={() => onHover(null)}>
      {events.map((event) => {
        const selected = event.id === selectedId;
        return (
          <li key={event.id} className="border-b border-rule">
            <button
              type="button"
              onClick={() => onSelect(event)}
              onMouseEnter={() => onHover(event.id)}
              onFocus={() => onHover(event.id)}
              onBlur={() => onHover(null)}
              aria-current={selected ? 'true' : undefined}
              data-hovered={event.id === hoveredId}
              className="group grid w-full grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-3 text-left data-[hovered=true]:bg-sunken aria-[current=true]:bg-sunken"
            >
              <span className="pt-0.5 text-right">
                <span className="block text-lg font-medium leading-none">{event.importance}</span>
                <span aria-hidden="true" className="mt-1.5 block h-0.5 bg-rule">
                  <span className="block h-full bg-ink" style={{ width: `${event.importance}%` }} />
                </span>
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  {labelled.has(event.id) && (
                    <span className="bg-breaking px-1 text-[11px] font-semibold uppercase leading-4 tracking-wide text-on-breaking">
                      {t.world.breaking}
                    </span>
                  )}
                  <span>{categoryLabel(event.category, t)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{event.location.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.world.outlets(event.outletCount)}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={event.startedAt} title={t.world.updatedAt(fmt.stamp(event.updatedAt))}>
                    {t.world.firstReport(fmt.stamp(event.startedAt))}
                  </time>
                </span>
                <span
                  className={`mt-1 block font-serif leading-snug group-hover:underline ${
                    selected ? 'font-semibold' : ''
                  } ${dense ? 'text-[15px]' : 'text-base'}`}
                >
                  {event.title}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
