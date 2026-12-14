import { useState } from 'react';
import { useElectricity } from '../../api/queries';
import type { Day } from '../../api/types';
import { PanelFrame } from '../../components/PanelFrame';
import { QueryView } from '../../components/QueryView';
import { Skeleton } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { CheapestWindowCallout } from './CheapestWindowCallout';
import { CurrentPrice, PriceModeToggle } from './CurrentPrice';
import { usePriceMode } from '../../lib/electricity';
import { DayToggle } from './DayToggle';
import { ElectricityChart } from './LazyElectricityChart';

export function ElectricityPanel() {
  const { t } = useI18n();
  const [day, setDay] = useState<Day>('today');
  // Bars grow only when the reader switches day: new data, not a page load.
  const [draw, setDraw] = useState<string | null>(null);
  const electricity = useElectricity(day);
  const [mode, setMode] = usePriceMode();

  return (
    <PanelFrame
      id="electricity"
      title={t.panels.electricity}
      more="/elekter"
      actions={
        <DayToggle
          day={day}
          onChange={(next) => {
            setDay(next);
            setDraw(next);
          }}
        />
      }
      freshness={electricity.data}
    >
      <QueryView query={electricity} skeleton={<ElectricitySkeleton />}>
        {(data) =>
          data.prices.length === 0 ? (
            <p className="text-sm text-muted">{t.electricity.noPrices}</p>
          ) : (
            <div className="space-y-4">
              <CurrentPrice data={data} mode={mode} />
              <PriceModeToggle mode={mode} onChange={setMode} />
              <ElectricityChart
                prices={data.prices}
                currentFrom={data.current?.from ?? null}
                highlight={data.cheapestWindow}
                mode={mode}
                draw={draw}
                label={t.electricity.chartLabel(day === 'today' ? t.electricity.today : t.electricity.tomorrow)}
              />
              {data.cheapestWindow && (
                <CheapestWindowCallout window={data.cheapestWindow} hours={data.cheapestWindow.hours} day={day} mode={mode} />
              )}
            </div>
          )
        }
      </QueryView>
    </PanelFrame>
  );
}

export function ElectricitySkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-12 w-40" />
      <div className="flex h-[180px] items-end gap-px">
        {Array.from({ length: 24 }, (_, index) => (
          <div key={index} className="flex-1" style={{ height: `${30 + 50 * Math.sin((index / 24) * Math.PI)}%` }}>
            <Skeleton className="h-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-3/4" />
    </div>
  );
}
