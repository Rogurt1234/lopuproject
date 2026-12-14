import { useQuery } from '@tanstack/react-query';
import type { CentralBank, MacroIndicator } from '../api/deviceTypes';
import { v10 } from '../api/v10';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { localName } from '../i18n/localise';
import { useI18n } from '../i18n/I18nProvider';

const HOUR = 60 * 60_000;

export function daysUntil(date: string | null): number | null {
  return date ? Math.ceil((Date.parse(`${date}T12:00:00Z`) - Date.now()) / 86_400_000) : null;
}

/**
 * /signaalid: the slow numbers behind the news. Central banks with their next meetings,
 * commodities, Estonia against the EU.
 */
export default function SignalsPage() {
  const { t, lang } = useI18n();
  const banks = useQuery({ queryKey: ['central-banks', lang], queryFn: () => v10.centralBanks(lang), staleTime: HOUR });
  const commodities = useQuery({ queryKey: ['commodities'], queryFn: v10.commodities, staleTime: 15 * 60_000 });
  const ee = useQuery({ queryKey: ['macro', 'ee'], queryFn: () => v10.macro('ee'), staleTime: 6 * HOUR });
  const eu = useQuery({ queryKey: ['macro', 'eu'], queryFn: () => v10.macro('eu'), staleTime: 6 * HOUR });

  return (
    <div>
      <PageHeader title={t.signals.title} lead={t.signals.lead} />
      <div className="grid gap-x-10 gap-y-10 py-6 lg:grid-cols-2">
        <section aria-labelledby="banks-heading" className="min-w-0">
          <h2 id="banks-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
            {t.signals.banks}
          </h2>
          <QueryView query={banks} skeleton={<SkeletonLines count={6} />}>
            {(data) => (
              <>
                <ul className="divide-y divide-rule">
                  {data.banks.map((bank) => (
                    <BankRow key={bank.id} bank={bank} />
                  ))}
                </ul>
                <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
              </>
            )}
          </QueryView>
        </section>

        <section aria-labelledby="commodities-heading" className="min-w-0">
          <h2 id="commodities-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
            {t.signals.commodities}
          </h2>
          <QueryView query={commodities} skeleton={<SkeletonLines count={6} />}>
            {(data) => (
              <>
                <table className="w-full text-sm">
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">{t.signals.name}</th>
                      <th scope="col">{t.signals.price}</th>
                      <th scope="col">{t.signals.change}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                          <span className="block font-medium">{localName(item, lang)}</span>
                          <span className="text-xs text-muted">
                            {item.unit} · {item.observedAt ? t.signals.observed(item.observedAt.slice(0, 10)) : t.state.unavailable}
                          </span>
                        </th>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {item.price === null ? '–' : `${new Intl.NumberFormat(t.locale, { maximumFractionDigits: 2 }).format(item.price)} ${item.currency}`}
                        </td>
                        <td className={`py-2.5 text-right tabular-nums ${item.changePct === null ? 'text-muted' : item.changePct >= 0 ? 'text-cheap' : 'text-dear'}`}>
                          {item.changePct === null ? '–' : (
                            <>
                              <span aria-hidden="true">{item.changePct >= 0 ? '▲ ' : '▼ '}</span>
                              {new Intl.NumberFormat(t.locale, { signDisplay: 'exceptZero', maximumFractionDigits: 1 }).format(item.changePct)}%
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted">{[...new Set(data.items.map((item) => item.attribution).filter(Boolean))].join(' · ')}</p>
              </>
            )}
          </QueryView>
        </section>

        <section aria-labelledby="macro-heading" className="min-w-0 lg:col-span-2">
          <h2 id="macro-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
            {t.signals.macro}
          </h2>
          <p className="mt-2 text-sm text-muted">{t.signals.macroLead}</p>
          {ee.data && eu.data ? (
            <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {ee.data.indicators.map((indicator) => (
                <SmallMultiple key={indicator.id} ee={indicator} eu={eu.data.indicators.find((item) => item.id === indicator.id) ?? null} />
              ))}
            </div>
          ) : ee.isError || eu.isError ? (
            <p className="mt-3 text-sm text-muted">{t.state.unavailable}</p>
          ) : (
            <SkeletonLines count={4} />
          )}
          {ee.data && <p className="mt-3 text-xs text-muted">{ee.data.source}</p>}
        </section>
      </div>
    </div>
  );
}

function BankRow({ bank }: { bank: CentralBank }) {
  const { t, fmt } = useI18n();
  const days = daysUntil(bank.nextMeeting);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-medium">{bank.name}</p>
        <p className="text-sm text-muted">
          {bank.nextMeeting ? t.signals.nextMeeting(fmt.calendarDate(bank.nextMeeting), days ?? 0) : t.signals.meetingUnknown}
        </p>
      </div>
      <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-sm">
        {bank.rates.map((rate) => (
          <div key={rate.id} className="contents">
            <dt className="truncate text-muted">{rate.name}</dt>
            <dd className="text-right tabular-nums">{fmt.number(rate.ratePct, 2)}%</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

const W = 240;
const H = 90;

/** One indicator, Estonia against the EU, with null periods left as gaps. */
function SmallMultiple({ ee, eu }: { ee: MacroIndicator; eu: MacroIndicator | null }) {
  const { t, fmt, lang } = useI18n();
  const periods = ee.values.map((value) => value.period);
  const values = [...ee.values, ...(eu?.values ?? [])].map((value) => value.value).filter((value): value is number => value !== null);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const x = (index: number) => (periods.length > 1 ? (index / (periods.length - 1)) * W : W / 2);
  const y = (value: number) => 6 + (1 - (value - min) / (max - min || 1)) * (H - 12);
  const path = (series: MacroIndicator['values']) => {
    let d = '';
    let pen = false;
    series.forEach((point) => {
      const index = periods.indexOf(point.period);
      if (point.value === null || index < 0) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`;
      pen = true;
    });
    return d;
  };
  const lastEe = [...ee.values].reverse().find((point) => point.value !== null);
  const lastEu = eu ? [...eu.values].reverse().find((point) => point.value !== null) : undefined;
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{localName(ee, lang)}</span>
        <span className="text-xs text-muted">{ee.unit}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-[90px] w-full" role="img" aria-label={t.signals.macroChart(localName(ee, lang))}>
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="stroke-rule" />
        {eu && <path d={path(eu.values)} fill="none" className="stroke-series-2" strokeWidth={2} />}
        <path d={path(ee.values)} fill="none" className="stroke-series-1" strokeWidth={2} />
      </svg>
      <p className="mt-1 flex gap-4 text-xs">
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-series-1" />
          {t.signals.estonia} {lastEe ? `${fmt.number(lastEe.value ?? 0, 1)} (${lastEe.period})` : '–'}
        </span>
        {eu && (
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-series-2" />
            {t.signals.eu} {lastEu ? `${fmt.number(lastEu.value ?? 0, 1)} (${lastEu.period})` : '–'}
          </span>
        )}
      </p>
    </figure>
  );
}

/** Dashboard column: the ECB, the most-watched commodities, and the next meeting. */
export function SignalsPanelBody() {
  const { t, fmt, lang } = useI18n();
  const banks = useQuery({ queryKey: ['central-banks', lang], queryFn: () => v10.centralBanks(lang), staleTime: HOUR });
  const commodities = useQuery({ queryKey: ['commodities'], queryFn: v10.commodities, staleTime: 15 * 60_000 });
  const ecb = banks.data?.banks[0];
  return (
    <div className="space-y-4 text-sm">
      {ecb && (
        <div>
          <p className="font-medium">{ecb.name}</p>
          <p className="text-3xl font-normal tabular-nums">{fmt.number(ecb.rates[0]?.ratePct ?? 0, 2)}%</p>
          <p className="text-muted">
            {ecb.rates[0]?.name} · {ecb.nextMeeting ? t.signals.nextMeeting(fmt.calendarDate(ecb.nextMeeting), daysUntil(ecb.nextMeeting) ?? 0) : t.signals.meetingUnknown}
          </p>
        </div>
      )}
      <ul className="divide-y divide-rule border-y border-rule">
        {(commodities.data?.items ?? []).slice(0, 4).map((item) => (
          <li key={item.id} className="flex justify-between gap-3 py-2">
            <span className="truncate">{localName(item, lang)}</span>
            <span className="tabular-nums">
              {item.price === null ? '–' : fmt.number(item.price, 2)} <span className="text-xs text-muted">{item.currency}</span>
              {item.changePct !== null && (
                <span className={`ml-2 ${item.changePct >= 0 ? 'text-cheap' : 'text-dear'}`}>
                  <span aria-hidden="true">{item.changePct >= 0 ? '▲' : '▼'}</span> {fmt.signed(item.changePct, 1)}%
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {banks.isError && commodities.isError && <p className="text-muted">{t.state.unavailable}</p>}
    </div>
  );
}
