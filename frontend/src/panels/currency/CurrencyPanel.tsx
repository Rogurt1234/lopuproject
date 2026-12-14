import { useCurrency } from '../../api/queries';
import { PanelFrame } from '../../components/PanelFrame';
import { QueryView } from '../../components/QueryView';
import { Skeleton } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { Num } from '../../motion/Num';
import { ChangeCell } from '../markets/ChangeCell';

export function CurrencyPanel() {
  const { t, fmt } = useI18n();
  const currency = useCurrency();

  return (
    <PanelFrame id="currency" title={t.panels.currency} freshness={currency.data}>
      <QueryView query={currency} skeleton={<CurrencySkeleton />}>
        {(data) => (
          <table className="w-full text-sm">
            <caption className="mb-2 text-left text-xs text-muted">
              {t.currency.caption(fmt.calendarDate(data.date))}
            </caption>
            <thead>
              <tr className="border-b border-rule text-xs text-muted">
                <th scope="col" className="pb-1.5 text-left font-normal">
                  {t.currency.code}
                </th>
                <th scope="col" className="pb-1.5 text-right font-normal">
                  {t.currency.rate}
                </th>
                <th scope="col" className="pb-1.5 text-right font-normal">
                  {t.currency.change}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {data.rates.map((rate) => (
                <tr key={rate.code}>
                  <th scope="row" className="py-1.5 text-left font-medium">
                    {rate.code}
                  </th>
                  <td className="py-1.5 text-right">
                    <Num value={rate.rate} decimals={4} />
                  </td>
                  <td className="py-1.5 text-right">
                    <ChangeCell value={rate.changePct} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryView>
    </PanelFrame>
  );
}

function CurrencySkeleton() {
  return (
    <div className="space-y-2.5">
      <Skeleton className="h-3 w-40" />
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-5 w-full" />
      ))}
    </div>
  );
}
