import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints';
import { v10 } from '../api/v10';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { weatherInfo } from '../lib/weatherCodes';

/**
 * /hommik: one readable front page for the morning: the top five stories (as filtered for this
 * reader), the weather, the cheapest electricity window, the week's price outlook, the portfolio's
 * change and today's calendar. Source text stays verbatim.
 */
export default function DigestPage() {
  const { t, fmt } = useI18n();
  const { user } = useAuth();
  const digest = useQuery({ queryKey: ['digest'], queryFn: v10.digest, enabled: Boolean(user), staleTime: 15 * 60_000 });
  // The digest reports a change of 0 € for an empty portfolio, so the line is shown only when there are holdings.
  const portfolio = useQuery({ queryKey: ['portfolio'], queryFn: api.portfolio, enabled: Boolean(user), staleTime: 15 * 60_000 });
  const hasHoldings = (portfolio.data?.holdings.length ?? 0) > 0;

  if (!user) {
    return (
      <div className="max-w-2xl">
        <PageHeader title={t.digest.title} lead={t.digest.signIn} />
        <Link to="/login" state={{ from: '/hommik' }} className="button mt-6 inline-flex">
          {t.header.login}
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-4xl">
      <QueryView query={digest} skeleton={<SkeletonLines count={10} />}>
        {(data) => {
          const content = data.content;
          const lead = content.stories[0];
          const rest = content.stories.slice(1, 5);
          const weather = content.weather;
          const info = weather ? weatherInfo(weather.current.code, t) : null;
          return (
            <>
              <header className="border-b-4 border-double border-ink pb-4 pt-6 text-center">
                <p className="text-sm uppercase tracking-[0.2em] text-muted">{fmt.longDate(new Date(`${data.date}T12:00:00Z`))}</p>
                <h1 className="mt-1 font-serif text-5xl font-semibold tracking-tight">{t.digest.title}</h1>
              </header>
              <div className="grid gap-8 py-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:divide-x md:divide-rule">
                <div className="min-w-0 space-y-6">
                  {lead && (
                    <section>
                      <h2 className="font-serif text-3xl font-semibold leading-tight">
                        {lead.lead?.url ? (
                          <a href={lead.lead.url} className="hover:underline">
                            {lead.title}
                          </a>
                        ) : (
                          lead.title
                        )}
                      </h2>
                      {lead.lead?.summary && <p className="mt-2 text-[17px] leading-relaxed">{lead.lead.summary}</p>}
                      <p className="mt-1 text-sm text-muted">{t.world.outlets(lead.outletCount)}</p>
                    </section>
                  )}
                  <ol className="divide-y divide-rule border-t border-rule">
                    {rest.map((story) => (
                      <li key={story.id} className="py-3">
                        <h3 className="font-serif text-xl font-semibold leading-snug">
                          {story.lead?.url ? (
                            <a href={story.lead.url} className="hover:underline">
                              {story.title}
                            </a>
                          ) : (
                            story.title
                          )}
                        </h3>
                        <p className="text-sm text-muted">{t.world.outlets(story.outletCount)}</p>
                      </li>
                    ))}
                  </ol>
                </div>
                <aside className="min-w-0 space-y-6 md:pl-8">
                  {weather && info && (
                    <section>
                      <h2 className="border-b border-ink pb-1 text-sm font-semibold">{t.panels.weather}</h2>
                      <p className="mt-2 flex items-center gap-2 text-4xl font-normal">
                        <info.Icon aria-hidden="true" className="size-8 text-muted" />
                        {fmt.temp(weather.current.tempC)}
                      </p>
                      <p className="text-sm">
                        {weather.city.name}, {weather.current.description || info.label}
                      </p>
                      {weather.daily[0] && (
                        <p className="text-sm text-muted">
                          {fmt.temp(weather.daily[0].minC)} … {fmt.temp(weather.daily[0].maxC)}
                        </p>
                      )}
                    </section>
                  )}
                  {content.electricity && (
                    <section>
                      <h2 className="border-b border-ink pb-1 text-sm font-semibold">{t.display.scenes.cheapestWindow}</h2>
                      <p className="mt-2 text-2xl">
                        {fmt.time(content.electricity.from)}–{fmt.time(content.electricity.to)}
                      </p>
                      {content.electricity.avgFinalCentsKwh !== undefined && (
                        <p className="text-sm text-muted">{t.electricity.avg(fmt.number(content.electricity.avgFinalCentsKwh, 1))}</p>
                      )}
                    </section>
                  )}
                  {content.forecast && content.forecast.days.length > 0 && (
                    <section>
                      <h2 className="border-b border-ink pb-1 text-sm font-semibold">{t.display.scenes.electricityWeek}</h2>
                      <ul className="mt-2 space-y-1 text-sm">
                        {content.forecast.days.slice(0, 4).map((day) => (
                          <li key={day.date} className="flex justify-between gap-3">
                            <span>{fmt.weekday(day.date)} {fmt.calendarDate(day.date)}</span>
                            <span className="tabular-nums">
                              {day.avgFinalCentsKwh === null ? '–' : fmt.number(day.avgFinalCentsKwh, 1)} {t.electricity.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1 text-xs text-muted">{t.display.scenes.forecastNote}</p>
                    </section>
                  )}
                  {content.portfolioChangeEur !== null && hasHoldings && (
                    <section>
                      <h2 className="border-b border-ink pb-1 text-sm font-semibold">{t.display.scenes.portfolio}</h2>
                      <p
                        className={`mt-2 text-2xl tabular-nums ${content.portfolioChangeEur > 0 ? 'text-cheap' : content.portfolioChangeEur < 0 ? 'text-dear' : ''}`}
                      >
                        {content.portfolioChangeEur !== 0 && <span aria-hidden="true">{content.portfolioChangeEur > 0 ? '▲ ' : '▼ '}</span>}
                        {fmt.signed(content.portfolioChangeEur, 2)} €
                      </p>
                    </section>
                  )}
                  <section>
                    <h2 className="border-b border-ink pb-1 text-sm font-semibold">{t.display.scenes.agenda}</h2>
                    {content.agenda && content.agenda.items.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-sm">
                        {content.agenda.items.slice(0, 6).map((item) => (
                          <li key={item.id} className="flex gap-3">
                            <span className="w-14 shrink-0 tabular-nums text-muted">{item.allDay ? t.display.scenes.allDay : fmt.time(item.from)}</span>
                            <span>{item.title}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted">{content.agenda ? t.display.scenes.agendaEmpty : t.digest.noCalendar}</p>
                    )}
                  </section>
                  {content.unavailable.length > 0 && <p className="text-xs text-muted">{t.digest.unavailable(content.unavailable.join(', '))}</p>}
                </aside>
              </div>
              <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
            </>
          );
        }}
      </QueryView>
    </article>
  );
}
