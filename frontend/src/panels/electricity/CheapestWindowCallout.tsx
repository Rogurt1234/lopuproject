import type { Day, FinalWindow } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { toCents, type PriceMode } from '../../lib/electricity';

/** "Odavaim 3 tundi täna: 02:00–05:00 · keskmiselt 18,4 s/kWh" (final price unless the exchange price is chosen). */
export function CheapestWindowCallout({ window, hours, day, mode }: { window: FinalWindow; hours: number; day: Day; mode: PriceMode }) {
  const { t, fmt } = useI18n();
  const dayLabel = day === 'today' ? t.electricity.today : t.electricity.tomorrow;
  const average = mode === 'final' && typeof window.avgFinalCentsKwh === 'number' ? window.avgFinalCentsKwh : toCents(window.avgPrice);
  return (
    <p className="border-l-2 border-accent pl-3 text-[15px] leading-snug">
      <span className="font-medium">{t.electricity.cheapest(hours, dayLabel, fmt.time(window.from), fmt.time(window.to))}</span>
      <span className="block text-sm text-muted">{t.electricity.avg(fmt.number(average, 1))}</span>
    </p>
  );
}
