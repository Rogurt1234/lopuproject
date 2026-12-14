import { useI18n } from '../i18n/I18nProvider';

export type BoardDeparture = { lineId: string; route: string; headsign: string; scheduledAt: string; minutesUntil: number; isRealtime?: boolean };
export type BoardStop = { id: string; name: string; departures: BoardDeparture[]; pending?: boolean };

/** The next departures at the chosen stops, as the wall display will list them (the first three stops, three departures each). */
export function DepartureBoard({ stops, loading = false }: { stops: BoardStop[]; loading?: boolean }) {
  const { t } = useI18n();
  const s = t.stops;
  if (stops.length === 0) return <p className="text-sm text-muted">{loading ? s.loading : s.previewEmpty}</p>;
  return (
    <div className="divide-y divide-rule rounded-lg border border-rule bg-sunken px-3">
      {stops.slice(0, 3).map((stop) => (
        <div key={stop.id} className="py-2">
          <p className="text-xs font-medium text-muted">{stop.name}</p>
          {stop.departures.length === 0 ? (
            <p className="text-sm text-muted">{stop.pending ? s.loading : s.noDepartures}</p>
          ) : (
            <ul>
              {stop.departures.slice(0, 3).map((departure) => (
                <li key={`${departure.lineId}-${departure.scheduledAt}`} className="flex gap-3 text-sm tabular-nums">
                  <span className="w-10 shrink-0 font-semibold">{departure.route}</span>
                  <span className="min-w-0 flex-1 truncate">{departure.headsign}</span>
                  <span className="shrink-0">{departure.minutesUntil <= 0 ? s.now : s.inMinutes(departure.minutesUntil)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
