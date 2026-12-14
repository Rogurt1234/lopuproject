import { useWeather } from '../../api/queries';
import type { City } from '../../api/types';
import { PanelFrame } from '../../components/PanelFrame';
import { QueryView } from '../../components/QueryView';
import { Skeleton } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { weatherInfo, windFrom } from '../../lib/weatherCodes';
import { Num } from '../../motion/Num';
import { DailyList } from './DailyList';
import { HourlyStrip } from './HourlyStrip';
import { NatureLine, RainSoon } from './WeatherExtras';

export function WeatherPanel({ city }: { city: City }) {
  const { t, fmt } = useI18n();
  const weather = useWeather(city.id);

  return (
    <PanelFrame id="weather" title={`${t.panels.weather} · ${city.name}`} freshness={weather.data}>
      <QueryView query={weather} skeleton={<WeatherSkeleton />}>
        {(data) => {
          const { current } = data;
          const { label, Icon } = weatherInfo(current.code, t);
          return (
            <div className="space-y-5">
              <div className="flex items-start gap-5">
                <div className="flex items-center gap-3">
                  <Icon aria-hidden="true" className="size-9 text-muted" strokeWidth={1.5} />
                  <p className="text-6xl font-normal leading-none tracking-tight">
                    <Num value={Math.round(current.tempC)} suffix="°" />
                  </p>
                </div>
                <div className="space-y-0.5 pt-0.5 text-sm">
                  <p className="font-medium">{label}</p>
                  <p className="text-muted">{t.weather.feelsLike(fmt.temp(current.feelsLikeC))}</p>
                  <p className="text-muted">
                    {t.weather.wind(fmt.number(current.windMs, 0, 1), windFrom(current.windDir, t))}
                  </p>
                  {current.precipMm > 0 && (
                    <p className="text-muted">{t.weather.precip(fmt.number(current.precipMm, 0, 1))}</p>
                  )}
                </div>
              </div>
              <RainSoon city={city} />
              <HourlyStrip hours={data.hourly} />
              <DailyList days={data.daily} />
              <NatureLine city={city} />
            </div>
          );
        }}
      </QueryView>
    </PanelFrame>
  );
}

function WeatherSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex gap-5">
        <Skeleton className="h-14 w-32" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <Skeleton className="h-16 w-full" />
      <div className="space-y-2">
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} className="h-5 w-full" />
        ))}
      </div>
    </div>
  );
}
