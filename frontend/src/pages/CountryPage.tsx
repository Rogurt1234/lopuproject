import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { v10, type CountryIndicator } from '../api/v10';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { Skeleton, SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { byStory } from '../lib/stories';
import { weatherInfo } from '../lib/weatherCodes';
import { categoryLabel } from '../world/category';

const Globe = lazy(() => import('../world/Globe').then((module) => ({ default: module.Globe })));

/**
 * /riik/:iso2: one country in Estonian eyes. Flag, localised name, capital, population, currency,
 * local time; World Bank indicators as small multiples; the capital's weather; its events on a map;
 * a news timeline; and trade with Estonia. Unavailable parts say so with their source dates.
 */
export default function CountryPage() {
  const { iso2 = '' } = useParams();
  const code = iso2.toUpperCase();
  const { t, fmt, lang } = useI18n();
  const country = useQuery({ queryKey: ['country', code, lang], queryFn: () => v10.country(code, lang), enabled: /^[A-Z]{2}$/.test(code) });
  const timeline = useQuery({ queryKey: ['country-timeline', code, lang], queryFn: () => v10.countryTimeline(code, lang), enabled: /^[A-Z]{2}$/.test(code) });

  return (
    <QueryView query={country} skeleton={<SkeletonLines count={10} />}>
      {(data) => {
        const profile = data.profile;
        const weather = data.weather;
        const info = weather?.code !== null && weather?.code !== undefined ? weatherInfo(weather.code, t) : null;
        // Estonia's own page has no "trade with Estonia" and no rate for the euro against itself.
        const isEstonia = data.iso2 === 'EE';
        const showRate = data.exchangeRate?.code !== 'EUR';
        const trade = data.estonia?.trade;
        const travel = data.estonia?.travelAdvisory;
        return (
          <div>
            <PageHeader title={data.name} lead={profile.capital ? t.country.capital(profile.capital) : undefined}>
              {profile.flagSvgUrl && <img src={profile.flagSvgUrl} alt={t.country.flag(data.name)} width={60} height={40} className="h-10 w-auto border border-rule" />}
            </PageHeader>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-rule py-5 text-sm sm:grid-cols-4">
              <Fact label={t.country.population}>
                {profile.population === null ? '–' : `${fmt.compact(profile.population)}${profile.populationYear ? ` (${profile.populationYear})` : ''}`}
              </Fact>
              <Fact label={t.country.currency}>{profile.currencies.map((currency) => `${currency.name} (${currency.code})`).join(', ') || '–'}</Fact>
              {showRate && (
                <Fact label={t.country.rate}>
                  {data.exchangeRate?.available && data.exchangeRate.rate !== null
                    ? `1 EUR = ${fmt.number(data.exchangeRate.rate, 2, 4)} ${data.exchangeRate.code}`
                    : t.state.unavailable}
                </Fact>
              )}
              <Fact label={t.country.languages}>{profile.languages.join(', ') || '–'}</Fact>
            </dl>

            <div className="grid gap-10 py-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="min-w-0 space-y-8">
                <section aria-labelledby="indicators-heading">
                  <h2 id="indicators-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                    {t.country.indicators}
                  </h2>
                  {data.indicators.available ? (
                    <div className="mt-4 grid gap-6 sm:grid-cols-2">
                      {data.indicators.items.map((indicator) => (
                        <IndicatorChart key={indicator.id} indicator={indicator} />
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted">{t.state.unavailable}</p>
                  )}
                  <p className="mt-3 text-xs text-muted">{data.indicators.source}</p>
                </section>

                <section aria-labelledby="events-heading">
                  <h2 id="events-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                    {t.country.events}
                  </h2>
                  <div className="mt-3 h-72 overflow-hidden border border-rule">
                    <Suspense fallback={<Skeleton className="h-full w-full" />}>
                      <Globe
                        events={data.events}
                        selectedId={null}
                        hoveredId={null}
                        camera={{ lat: profile.lat, lon: profile.lon, zoom: 3, duration: 0, key: code }}
                        highlightIso2={[code]}
                        onSelect={() => undefined}
                        compact
                        className="h-full"
                      />
                    </Suspense>
                  </div>
                  <ul className="mt-3 divide-y divide-rule">
                    {data.events.slice(0, 6).map((event) => (
                      <li key={event.id} className="py-2 text-sm">
                        <span className="text-xs text-muted">
                          {categoryLabel(event.category, t)} · {event.location.name} · {fmt.stamp(event.startedAt)}
                        </span>
                        <Link to={`/maailm?sundmus=${encodeURIComponent(event.id)}`} className="block font-serif text-base hover:underline">
                          {event.title}
                        </Link>
                      </li>
                    ))}
                    {data.events.length === 0 && <li className="py-2 text-sm text-muted">{t.country.noEvents}</li>}
                  </ul>
                </section>
              </div>

              <aside className="min-w-0 space-y-8">
                <section aria-labelledby="capital-weather">
                  <h2 id="capital-weather" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                    {t.country.weather(weather?.capital ?? profile.capital ?? data.name)}
                  </h2>
                  {weather?.available && weather.tempC !== null ? (
                    <p className="mt-3 flex items-center gap-3 text-4xl font-normal">
                      {info && <info.Icon aria-hidden="true" className="size-8 text-muted" />}
                      {fmt.temp(weather.tempC)}
                      <span className="text-base">{weather.description}</span>
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-muted">{t.state.unavailable}</p>
                  )}
                </section>

                {!isEstonia && (
                  <section aria-labelledby="trade-heading">
                    <h2 id="trade-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                      {t.country.trade}
                    </h2>
                    {trade?.available && trade.exportsEur !== null && trade.importsEur !== null ? (
                      <TradeBars exports={trade.exportsEur} imports={trade.importsEur} year={trade.year} />
                    ) : (
                      <p className="mt-2 text-sm text-muted">{t.state.unavailable}</p>
                    )}
                    {trade?.source && <p className="mt-2 text-xs text-muted">{trade.source}</p>}
                  </section>
                )}

                {travel?.exists && travel.url && (
                  <p className="text-sm">
                    <a href={travel.url} className="text-accent underline" rel="noreferrer">
                      {t.country.travel}
                    </a>
                    <span className="block text-xs text-muted">{t.country.travelNote}</span>
                  </p>
                )}

                <section aria-labelledby="news-heading">
                  <h2 id="news-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                    {t.country.news}
                  </h2>
                  <QueryView query={timeline} skeleton={<SkeletonLines count={5} />}>
                    {(items) => (
                      <ol className="mt-2 border-l border-rule">
                        {byStory(items.news).slice(0, 12).map(({ article, outlets }) => (
                          <li key={article.id} className="relative pb-3 pl-4">
                            <span aria-hidden="true" className="absolute -left-[3px] top-2 size-1.5 rounded-full bg-ink" />
                            <p className="text-xs text-muted">
                              {fmt.stamp(article.publishedAt)}
                              {article.publishedAtEstimated && ` · ${t.country.estimated}`} · {article.sourceName}
                              {outlets > 1 && ` · ${t.news.outlets(outlets)}`}
                            </p>
                            <a href={article.url} className="font-serif text-[15px] leading-snug hover:underline">
                              {article.title}
                            </a>
                          </li>
                        ))}
                        {items.news.length === 0 && <li className="pl-4 text-sm text-muted">{t.country.noNews}</li>}
                      </ol>
                    )}
                  </QueryView>
                </section>
              </aside>
            </div>
            <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
          </div>
        );
      }}
    </QueryView>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

const W = 260;
const H = 80;

function IndicatorChart({ indicator }: { indicator: CountryIndicator }) {
  const { t, fmt } = useI18n();
  const points = indicator.values.filter((value): value is { year: number; value: number } => value.value !== null);
  const latest = points[points.length - 1];
  if (points.length === 0) {
    return (
      <figure>
        <figcaption className="text-sm font-medium">{indicator.name}</figcaption>
        <p className="text-sm text-muted">{t.state.unavailable}</p>
      </figure>
    );
  }
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (index: number) => (points.length > 1 ? (index / (points.length - 1)) * W : W / 2);
  const y = (value: number) => 6 + (1 - (value - min) / (max - min || 1)) * (H - 12);
  const big = Math.abs(latest?.value ?? 0) >= 1e6;
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{indicator.name}</span>
        <span className="tabular-nums">
          {latest ? (big ? fmt.compact(latest.value) : fmt.number(latest.value, 1)) : '–'} <span className="text-xs text-muted">{indicator.unit} · {latest?.year}</span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-20 w-full" role="img" aria-label={`${indicator.name}: ${points.map((point) => `${point.year} ${big ? fmt.compact(point.value) : fmt.number(point.value, 1)}`).join(', ')}`}>
        <polyline points={points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ')} fill="none" className="stroke-series-1" strokeWidth={2} />
        {points.map((point, index) => (
          <circle key={point.year} cx={x(index)} cy={y(point.value)} r={2.5} className="fill-series-1" />
        ))}
      </svg>
      <p className="flex justify-between text-[11px] text-muted">
        <span>{points[0]?.year}</span>
        <span>{latest?.year}</span>
      </p>
    </figure>
  );
}

function TradeBars({ exports, imports, year }: { exports: number; imports: number; year: number | null }) {
  const { t, fmt } = useI18n();
  const max = Math.max(exports, imports, 1);
  const rows = [
    { label: t.country.exports, value: exports },
    { label: t.country.imports, value: imports },
  ];
  return (
    <div className="mt-3 space-y-2 text-sm">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex justify-between">
            <span>{row.label}</span>
            <span className="tabular-nums">{fmt.compact(row.value)} €</span>
          </div>
          <div className="mt-1 h-2 bg-rule" aria-hidden="true">
            <div className="h-full bg-ink" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">{t.country.tradeYear(year ?? 0)}</p>
    </div>
  );
}

