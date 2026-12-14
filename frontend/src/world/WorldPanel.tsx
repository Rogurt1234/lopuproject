import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEvents } from '../api/queries';
import type { WorldEvent } from '../api/types';
import { PanelFrame } from '../components/PanelFrame';
import { QueryView } from '../components/QueryView';
import { Skeleton, SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { EventList } from './EventList';
import { EVENT_PARAM, WORLD_PATH } from './JustIn';

const Globe = lazy(() => import('./Globe').then((module) => ({ default: module.Globe })));

const SHOWN = 4;
const GLOBE_CLASS = 'h-[220px] w-full sm:h-[260px]';

/** Dashboard panel: a small globe with the day's most covered events, leading to /maailm. */
export function WorldPanel() {
  const { t } = useI18n();
  const events = useEvents();
  const navigate = useNavigate();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const open = (id: string) => navigate(`${WORLD_PATH}?${EVENT_PARAM}=${encodeURIComponent(id)}`);
  const top: WorldEvent[] = (events.data?.events ?? []).slice(0, SHOWN);

  return (
    <PanelFrame id="world" title={t.world.compactTitle} more={WORLD_PATH} freshness={events.data}>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Suspense fallback={<Skeleton className={GLOBE_CLASS} />}>
            <Globe
              compact
              events={events.data?.events ?? []}
              selectedId={null}
              hoveredId={hoveredId}
              camera={null}
              highlightIso2={[]}
              onSelect={open}
              onHover={setHoveredId}
              className={GLOBE_CLASS}
            />
          </Suspense>
          <QueryView query={events} skeleton={<SkeletonLines count={4} />}>
            {() =>
              top.length === 0 ? (
                <p className="text-sm text-muted">{t.world.empty}</p>
              ) : (
                <EventList
                  events={top}
                  selectedId={null}
                  hoveredId={hoveredId}
                  onHover={setHoveredId}
                  onSelect={(event) => open(event.id)}
                  dense
                />
              )
            }
          </QueryView>
        </div>
    </PanelFrame>
  );
}
