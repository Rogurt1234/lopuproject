import type { WeatherResponse } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { tallinnDateKey } from '../../i18n/format';
import { weatherInfo } from '../../lib/weatherCodes';

/** Seven days with each day's min–max drawn on the week's shared temperature scale. */
export function DailyList({ days }: { days: WeatherResponse['daily'] }) {
  const { t, fmt } = useI18n();
  const today = tallinnDateKey();
  const low = Math.min(...days.map((day) => day.minC));
  const high = Math.max(...days.map((day) => day.maxC));
  const span = Math.max(high - low, 1);

  return (
    <section aria-label={t.weather.week}>
      <h3 className="mb-1 text-xs font-medium text-muted">{t.weather.week}</h3>
      <ul className="divide-y divide-rule text-sm">
        {days.map((day) => {
          const { label, Icon } = weatherInfo(day.code, t);
          const left = ((day.minC - low) / span) * 100;
          const width = Math.max(((day.maxC - day.minC) / span) * 100, 2);
          return (
            <li key={day.date} className="grid grid-cols-[4rem_1.25rem_2.25rem_1fr_2.25rem] items-center gap-2 py-1.5">
              <span className="capitalize">{day.date === today ? t.weather.today : fmt.weekday(day.date)}</span>
              <Icon aria-label={label} role="img" className="size-4 text-muted" />
              <span className="text-right text-muted">{fmt.temp(day.minC)}</span>
              <span aria-hidden="true" className="relative h-1 bg-rule">
                <span className="absolute inset-y-0 bg-ink/70" style={{ left: `${left}%`, width: `${width}%` }} />
              </span>
              <span className="text-right font-medium">{fmt.temp(day.maxC)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
