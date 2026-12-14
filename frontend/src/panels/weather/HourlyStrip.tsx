import { useEffect, useRef, useState } from 'react';
import type { WeatherResponse } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { weatherInfo } from '../../lib/weatherCodes';

/** Narrowest readable column for an hour (time, icon, temperature, rain chance). */
const MIN_COLUMN_PX = 40;
const HOURS = 24;

/**
 * The next 24 hours, always fitting the panel: every hour when there is room, otherwise every 2nd
 * or 3rd hour (so the whole day still shows). No scrollbar.
 */
export function HourlyStrip({ hours }: { hours: WeatherResponse['hourly'] }) {
  const { t, fmt } = useI18n();
  const list = useRef<HTMLOListElement>(null);
  const [step, setStep] = useState(1);

  useEffect(() => {
    const element = list.current;
    if (!element) return undefined;
    const fit = () => {
      const columns = Math.max(1, Math.floor(element.clientWidth / MIN_COLUMN_PX));
      setStep(columns >= HOURS ? 1 : columns >= HOURS / 2 ? 2 : 3);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const shown = hours.slice(0, HOURS).filter((_, index) => index % step === 0);
  return (
    <section aria-label={t.weather.next24}>
      <h3 className="mb-2 text-xs font-medium text-muted">
        {t.weather.next24}
        {step > 1 && <span className="font-normal"> · {t.weather.everyNthHour(step)}</span>}
      </h3>
      <ol ref={list} className="grid border-y border-rule py-2" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((hour) => {
          const { label, Icon } = weatherInfo(hour.code, t);
          return (
            <li key={hour.time} className="flex min-w-0 flex-col items-center gap-1 text-sm">
              <time dateTime={hour.time} className="text-xs text-muted">
                {fmt.time(hour.time).slice(0, 2)}
              </time>
              <Icon aria-label={label} role="img" className="size-4 text-muted" />
              <span>{fmt.temp(hour.tempC)}</span>
              <span className="sr-only">{t.weather.precipProb(hour.precipProb)}</span>
              <span aria-hidden="true" className={`text-xs ${hour.precipProb >= 30 ? 'text-accent' : 'text-muted'}`}>
                {hour.precipProb > 0 ? `${hour.precipProb}%` : ' '}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
