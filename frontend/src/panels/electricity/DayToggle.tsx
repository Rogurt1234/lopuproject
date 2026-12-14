import { useElectricity } from '../../api/queries';
import type { Day } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';

/** Today / tomorrow switch; tomorrow stays disabled until Nord Pool has published its prices. */
export function DayToggle({ day, onChange, compact = false }: { day: Day; onChange: (day: Day) => void; compact?: boolean }) {
  const { t } = useI18n();
  const tomorrow = useElectricity('tomorrow');
  const tomorrowReady = tomorrow.data?.available === true;
  const pending = tomorrow.data !== undefined && !tomorrowReady;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div role="group" aria-label={t.electricity.dayToggle} className={compact ? 'segmented segmented-sm' : 'segmented'} data-no-open>
        <button type="button" aria-pressed={day === 'today'} onClick={() => onChange('today')}>
          {t.electricity.today}
        </button>
        <button
          type="button"
          aria-pressed={day === 'tomorrow'}
          aria-describedby={pending && !compact ? 'tomorrow-pending' : undefined}
          disabled={!tomorrowReady}
          onClick={() => onChange('tomorrow')}
        >
          {t.electricity.tomorrow}
        </button>
      </div>
      {pending && !compact && (
        <p id="tomorrow-pending" className="text-xs text-muted">
          {t.electricity.tomorrowPending}
        </p>
      )}
    </div>
  );
}
