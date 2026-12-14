import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { v10 } from '../api/v10';
import { accountSource, favouritesApi, type StopFavourite } from '../stops/api';
import { prefetchStopPicker, StopPickerDialog } from '../stops/StopPickerDialog';
import { useOwnerPlace } from '../stops/useOwnerPlace';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { useListMotion } from '../motion/useListMotion';

const DEPARTURES_REFRESH_MS = 30_000;
const FAVOURITES_KEY = ['transport-favourites'] as const;

/**
 * /liikumine: the account's favourite stops in their order, with departures (live where the operator sends them,
 * timetable otherwise), chosen on the map; and the Tallinn airport board.
 */
export default function TransportPage() {
  const { t } = useI18n();
  const client = useQueryClient();
  const favourites = useQuery({ queryKey: FAVOURITES_KEY, queryFn: favouritesApi.get });
  const save = useMutation({
    mutationFn: (next: StopFavourite[]) => favouritesApi.put(next),
    onMutate: (next) => {
      client.setQueryData<{ favourites: StopFavourite[] }>(FAVOURITES_KEY, { favourites: next });
    },
    onSettled: () => client.invalidateQueries({ queryKey: FAVOURITES_KEY }),
  });
  const place = useOwnerPlace();
  const [picking, setPicking] = useState(false);
  useEffect(() => prefetchStopPicker(), []);
  const list = favourites.data?.favourites ?? [];
  const boards = useListMotion<HTMLDivElement>();

  return (
    <div>
      <PageHeader title={t.transport.title} lead={t.transport.lead} />
      <div className="grid gap-10 py-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-2">
            <h2 className="font-serif text-xl font-semibold">{t.transport.stops}</h2>
            <button type="button" className="button-quiet h-11" onClick={() => setPicking(true)}>
              {t.stops.open}
            </button>
          </div>
          <QueryView query={favourites} skeleton={<SkeletonLines count={4} />}>
            {() =>
              list.length === 0 ? (
                <p className="text-sm text-muted">{t.transport.noFavourites}</p>
              ) : (
                <div ref={boards} className="space-y-6">
                  {list.map((favourite) => (
                    <StopBoard key={favourite.stopId} favourite={favourite} onRemove={() => save.mutate(list.filter((item) => item.stopId !== favourite.stopId))} />
                  ))}
                </div>
              )
            }
          </QueryView>
          {save.isError && (
            <p role="alert" className="text-sm text-dear">
              {t.calendar.saveFailed}
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-8">
          <Airport />
        </div>
      </div>
      <StopPickerDialog
        open={picking}
        onClose={() => setPicking(false)}
        source={accountSource}
        start={place.start}
        home={place.home}
        favourites={list}
        onChange={(next) => save.mutate(next)}
      />
    </div>
  );
}

/** One favourite stop as a departure board: the chosen line and direction only, when one was chosen. */
function StopBoard({ favourite, onRemove }: { favourite: StopFavourite; onRemove: () => void }) {
  const { t, fmt } = useI18n();
  const detail = useQuery({ queryKey: ['stop-detail', accountSource.id, favourite.stopId], queryFn: () => accountSource.detail?.(favourite.stopId) ?? Promise.reject(new Error('no detail')), staleTime: DEPARTURES_REFRESH_MS });
  const departures = useQuery({ queryKey: ['departures', favourite.stopId], queryFn: () => v10.departures(favourite.stopId), refetchInterval: DEPARTURES_REFRESH_MS });
  const name = detail.data?.stop.name ?? t.stops.stopId(favourite.stopId);
  const line = favourite.lineId ? detail.data?.lines.find((item) => item.id === favourite.lineId) : undefined;
  return (
    <section aria-label={name} className="bg-board text-board-ink">
      <div className="flex items-center justify-between border-b border-board-rule px-4 py-2">
        <h3 className="font-semibold text-amber">
          {name}
          {line && <span className="ml-2 text-sm font-normal text-board-muted">{t.stops.oneLine(line.label, favourite.direction !== undefined ? (line.directions[favourite.direction]?.label ?? null) : null)}</span>}
        </h3>
        <button type="button" className="flex size-11 items-center justify-center text-board-muted hover:text-board-ink" aria-label={t.transport.removeStop(name)} onClick={onRemove}>
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      <QueryView query={departures} skeleton={<div className="p-4"><SkeletonLines count={4} /></div>}>
        {(data) => {
          const rows = (data?.departures ?? []).filter((departure) => !favourite.lineId || !line || departure.route === line.label).slice(0, 8);
          return (
            <ul className="divide-y divide-board-rule text-sm">
              {rows.map((departure) => {
                const at = departure.realtimeAt ?? departure.scheduledAt;
                const minutes = Math.max(0, departure.minutesUntil);
                return (
                  <li key={`${departure.route}-${departure.scheduledAt}`} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto_4.5rem] items-center gap-3 px-4 py-2">
                    <span className="bg-board-raised text-center font-semibold">{departure.route}</span>
                    <span className="truncate">{departure.headsign}</span>
                    <span className="tabular-nums">{fmt.time(at)}</span>
                    <span className="text-right text-xs text-board-muted">
                      {t.display.scenes.inMinutes(minutes)}
                      <span className="block">
                        {departure.isRealtime
                          ? departure.delaySeconds && Math.abs(departure.delaySeconds) >= 60
                            ? t.transport.delay(Math.round(departure.delaySeconds / 60))
                            : t.display.scenes.live
                          : t.display.scenes.timetable}
                      </span>
                    </span>
                  </li>
                );
              })}
              {rows.length === 0 && <li className="px-4 py-3 text-board-muted">{t.display.scenes.noDepartures}</li>}
            </ul>
          );
        }}
      </QueryView>
    </section>
  );
}

function Airport() {
  const { t, fmt } = useI18n();
  const [direction, setDirection] = useState<'departures' | 'arrivals'>('departures');
  const airport = useQuery({ queryKey: ['airport', direction], queryFn: () => v10.airport(direction), refetchInterval: 5 * 60_000 });
  const now = Date.now();
  return (
    <section aria-labelledby="airport-heading">
      <div className="flex items-end justify-between gap-3 border-b border-rule pb-2">
        <h2 id="airport-heading" className="font-serif text-xl font-semibold">
          {t.transport.airport}
        </h2>
        <div role="group" aria-label={t.transport.airport} className="flex">
          {(['departures', 'arrivals'] as const).map((value) => (
            <button key={value} type="button" className="chip -ml-px first:ml-0" aria-pressed={direction === value} onClick={() => setDirection(value)}>
              {t.transport.directions[value]}
            </button>
          ))}
        </div>
      </div>
      <QueryView query={airport} skeleton={<SkeletonLines count={6} />}>
        {(data) => {
          const flights = data.flights.filter((flight) => Date.parse(flight.estimatedAt ?? flight.scheduledAt) >= now - 30 * 60_000).slice(0, 10);
          return (
            <>
              <table className="mt-2 w-full text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th scope="col" className="py-1 font-normal">{t.transport.time}</th>
                    <th scope="col" className="py-1 font-normal">{direction === 'departures' ? t.transport.to : t.transport.from}</th>
                    <th scope="col" className="py-1 font-normal">{t.transport.flight}</th>
                    <th scope="col" className="py-1 text-right font-normal">{t.transport.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {flights.map((flight) => (
                    <tr key={flight.id}>
                      <td className="py-1.5 tabular-nums">
                        {fmt.time(flight.scheduledAt)}
                        {flight.estimatedAt && flight.estimatedAt !== flight.scheduledAt && <span className="block text-xs text-muted">{t.transport.estimated(fmt.time(flight.estimatedAt))}</span>}
                      </td>
                      <td className="py-1.5">{flight.destination || '–'}</td>
                      <td className="py-1.5 text-muted">{flight.number}</td>
                      <td className="py-1.5 text-right">{flight.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.attribution && <p className="mt-1 text-xs text-muted">{data.attribution}</p>}
            </>
          );
        }}
      </QueryView>
    </section>
  );
}

