import { useState } from 'react';
import type { Article } from '../api/types';
import { ErrorNote } from '../components/QueryView';
import { useI18n } from '../i18n/I18nProvider';
import { usePrefs } from '../prefs/PrefsProvider';
import { ElectricityModule, MapModule, MarketsModule, WorldModule } from './BigModules';
import { MODULE_IDS } from './modules';
import { NewsModule } from './NewsModule';
import { OverviewSkeleton } from './OverviewSkeleton';
import { CalendarModule, SignalsModule, StopsModule, WeatherModule } from './SmallModules';

const ALL: ReadonlySet<string> = new Set(MODULE_IDS);

/** Every module: one screen on large screens, one scrolling page on phones. */
export default function OverviewGrid() {
  const { t } = useI18n();
  const { prefs, error } = usePrefs();
  const [lead, setLead] = useState<Article | null>(null);

  if (!prefs) {
    if (error) return <ErrorNote error={error} onRetry={() => window.location.reload()} />;
    return <OverviewSkeleton />;
  }
  // One fixed set of modules: each one that has nothing to show yet says how to fill it.
  const on: ReadonlySet<string> = ALL;

  const top = on.has('news') || on.has('world') || on.has('map') || on.has('markets');
  const right = on.has('world') || on.has('map') || on.has('markets');
  const bottom = ['electricity', 'weather', 'stops', 'calendar', 'signals'].some((id) => on.has(id));
  return (
    <div className="dashboard-enter flex flex-col gap-3 py-3 desk:h-full desk:py-0">
      <h1 className="sr-only">{t.dashboard.heading}</h1>
      {top && (
        <div className="flex flex-col gap-3 desk:min-h-0 desk:flex-[2.2] desk:flex-row">
          {on.has('news') && (
            <NewsModule
              prefs={prefs}
              onLeadChange={setLead}
              className={`h-[34rem] desk:h-auto desk:min-h-0 ${right ? 'desk:w-[34%] desk:shrink-0' : 'desk:flex-1'}`}
            />
          )}
          {right && (
            <div className="flex min-w-0 flex-col gap-3 desk:min-h-0 desk:flex-1">
              {(on.has('world') || on.has('map')) && (
                <div className="grid gap-3 md:grid-cols-2 desk:min-h-0 desk:flex-1">
                  {on.has('world') && <WorldModule lead={lead} />}
                  {on.has('map') && <MapModule />}
                </div>
              )}
              {on.has('markets') && (
                <div className="flex flex-col sm:h-[19rem] desk:h-auto desk:min-h-0 desk:flex-1">
                  <MarketsModule />
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {bottom && (
        <div className="grid gap-3 md:grid-cols-2 desk:flex desk:min-h-[15.5rem] desk:flex-1">
          {on.has('electricity') && <ElectricityModule />}
          {on.has('weather') && <WeatherModule city={prefs.city} />}
          {on.has('stops') && <StopsModule />}
          {on.has('calendar') && <CalendarModule />}
          {on.has('signals') && <SignalsModule />}
        </div>
      )}
    </div>
  );
}
