import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { v10 } from '../../api/v10';
import { useAuth } from '../../auth/AuthProvider';
import { PanelFrame } from '../../components/PanelFrame';
import { QueryView } from '../../components/QueryView';
import { SkeletonLines } from '../../components/Skeleton';
import { localName } from '../../i18n/localise';
import { useI18n } from '../../i18n/I18nProvider';
import { SignalsPanelBody } from '../../pages/SignalsPage';

const DEPARTURES_REFRESH_MS = 30_000;

export function SignalsPanel() {
  const { t } = useI18n();
  return (
    <PanelFrame id="signals" title={t.panels.signals} more="/signaalid">
      <SignalsPanelBody />
    </PanelFrame>
  );
}

/** The links and the grid as a small departure board. */
export function BalticPanel() {
  const { t, fmt, lang } = useI18n();
  const baltic = useQuery({ queryKey: ['baltic'], queryFn: v10.baltic, refetchInterval: 5 * 60_000 });
  return (
    <PanelFrame id="baltic" title={t.panels.baltic} more="/laanemeri" freshness={baltic.data?.interconnectors ?? undefined}>
      <QueryView query={baltic} skeleton={<SkeletonLines count={4} />}>
        {(data) => (
          <div className="space-y-3 text-sm">
            <ul className="divide-y divide-board-rule bg-board text-board-ink">
              {(data.interconnectors?.interconnectors ?? []).map((link) => (
                <li key={link.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{link.name}</span>
                    <span className="text-xs text-board-muted">
                      {link.flowMw === null ? '' : link.flowMw >= 0 ? `${link.from} → ${link.to}` : `${link.to} → ${link.from}`}
                    </span>
                  </span>
                  <span className="text-right tabular-nums">
                    {link.flowMw === null ? '–' : `${fmt.number(Math.abs(link.flowMw), 0)} MW`}
                    <span className={`block text-xs ${link.status === 'normal' ? 'text-board-up' : link.status === null ? 'text-board-muted' : 'text-board-down'}`}>
                      {t.display.scenes.linkStatus(link.status ?? 'unknown')}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {data.grid?.available && (
              <p className="text-muted">
                {t.onboarding.features.gridNow(fmt.number(data.grid.productionMw ?? 0, 0), fmt.number(data.grid.consumptionMw ?? 0, 0))}
                {data.grid.mix.length > 0 && ` · ${data.grid.mix.map((part) => `${localName(part, lang)} ${fmt.number(part.mw, 0)}`).join(', ')}`}
              </p>
            )}
          </div>
        )}
      </QueryView>
    </PanelFrame>
  );
}

/** Favourite stops with live departures (every 30 s); a guest is pointed to the transport page. */
export function TransportPanel() {
  const { t, fmt } = useI18n();
  const { user } = useAuth();
  const stops = useQuery({ queryKey: ['my-stops'], queryFn: v10.myStops, enabled: Boolean(user) });
  const first = stops.data?.stops[0];
  const departures = useQuery({
    queryKey: ['departures', first?.id],
    queryFn: () => v10.departures(first?.id ?? ''),
    enabled: Boolean(first),
    refetchInterval: DEPARTURES_REFRESH_MS,
  });
  return (
    <PanelFrame id="transport" title={t.panels.transport} more="/liikumine">
      {!user || (stops.data && stops.data.stops.length === 0) ? (
        <p className="text-sm text-muted">
          {t.transport.noFavourites}{' '}
          <Link to="/liikumine" className="text-accent underline">
            {t.transport.addFavourite}
          </Link>
        </p>
      ) : (
        <QueryView query={departures} skeleton={<SkeletonLines count={5} />}>
          {(data) => (
            <div className="bg-board text-board-ink">
              <p className="border-b border-board-rule px-3 py-1.5 text-sm font-semibold text-amber">{data?.stop.name ?? first?.name}</p>
              <ul className="divide-y divide-board-rule text-sm">
                {(data?.departures ?? []).slice(0, 6).map((departure) => (
                  <li key={`${departure.route}-${departure.scheduledAt}`} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5">
                    <span className="bg-board-raised text-center font-semibold">{departure.route}</span>
                    <span className="truncate">{departure.headsign}</span>
                    <span className="tabular-nums">
                      {fmt.time(departure.realtimeAt ?? departure.scheduledAt)}
                      <span className="ml-1 text-xs text-board-muted">{departure.isRealtime ? t.display.scenes.live : t.display.scenes.timetable}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </QueryView>
      )}
    </PanelFrame>
  );
}

/** Today's digest: the five stories and a link to the full front page. */
export function DigestPanel() {
  const { t } = useI18n();
  const { user } = useAuth();
  const digest = useQuery({ queryKey: ['digest'], queryFn: v10.digest, enabled: Boolean(user), staleTime: 15 * 60_000 });
  return (
    <PanelFrame id="digest" title={t.panels.digest} more="/hommik">
      {!user ? (
        <p className="text-sm text-muted">
          {t.digest.signIn}{' '}
          <Link to="/login" className="text-accent underline">
            {t.header.login}
          </Link>
        </p>
      ) : (
        <QueryView query={digest} skeleton={<SkeletonLines count={5} />}>
          {(data) => (
            <ol className="space-y-2">
              {data.content.stories.slice(0, 5).map((story, index) => (
                <li key={story.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2">
                  <span className="font-serif font-semibold text-muted">{index + 1}</span>
                  <span className="font-serif text-[15px] leading-snug">{story.title}</span>
                </li>
              ))}
            </ol>
          )}
        </QueryView>
      )}
    </PanelFrame>
  );
}
