import { useQuery } from '@tanstack/react-query';
import type { City } from '../../api/types';
import { v10 } from '../../api/v10';
import { useI18n } from '../../i18n/I18nProvider';

/**
 * The next two hours of precipitation (model nowcast, labelled as such): "rain starts in about 25
 * minutes", or nothing to report. Unknown precipitation stays unknown, never zero.
 */
export function RainSoon({ city }: { city: City }) {
  const { t } = useI18n();
  const nowcast = useQuery({ queryKey: ['nowcast', city.id], queryFn: () => v10.nowcast(city.lat, city.lon), refetchInterval: 10 * 60_000 });
  const data = nowcast.data;
  if (!data?.available) return null;
  const raining = (data.slots[0]?.precipMm ?? 0) > 0;
  const text = raining
    ? t.weather.rainingNow
    : data.rainStartsInMinutes !== null
      ? t.weather.rainStarts(Math.max(5, Math.round(data.rainStartsInMinutes / 5) * 5))
      : t.weather.noRainSoon;
  return (
    <p className="border-l-2 border-accent pl-3 text-sm">
      {text}
      <span className="block text-xs text-muted">{t.weather.nowcastNote}</span>
    </p>
  );
}

/** Air quality and the planetary Kp index (aurora chance), with their sources. */
export function NatureLine({ city }: { city: City }) {
  const { t, fmt } = useI18n();
  const nature = useQuery({ queryKey: ['nature', city.id], queryFn: () => v10.nature(city.id), staleTime: 15 * 60_000 });
  const air = nature.data?.air;
  const kp = nature.data?.aurora.current?.kp ?? null;
  if (!air?.available && kp === null) return null;
  return (
    <p className="text-xs text-muted">
      {air?.available && air.europeanAqi !== null && t.weather.airQuality(fmt.number(air.europeanAqi, 0))}
      {kp !== null && (
        <>
          {air?.available ? ' · ' : ''}
          {t.weather.kp(fmt.number(kp, 1))}
          {kp >= 5 && <span className="font-medium text-ink"> · {t.weather.auroraPossible}</span>}
        </>
      )}
    </p>
  );
}
