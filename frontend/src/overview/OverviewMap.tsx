import { Link } from 'react-router-dom';
import type { WorldEvent } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { EVENT_PARAM, WORLD_PATH } from '../world/JustIn';
import { useOpenDetail } from './ModuleCard';

const WIDTH = 640;
const HEIGHT = 240;

/** Equirectangular projection matching the Natural Earth outline. */
function markers(events: WorldEvent[]) {
  const cells = new Set<string>();
  return events.flatMap((event) => {
    const { lon, lat } = event.location;
    if (lon < -180 || lon > 180 || lat < -60 || lat > 84) return [];
    const x = ((lon + 180) / 360) * WIDTH;
    const y = ((84 - lat) / 144) * HEIGHT;
    const cell = `${Math.round(x / 14)}:${Math.round(y / 14)}`;
    if (cells.has(cell)) return [];
    cells.add(cell);
    return [{ event, x, y }];
  });
}

export function OverviewMap({ events }: { events: WorldEvent[] }) {
  const { t } = useI18n();
  const open = useOpenDetail();
  return (
    <figure className="relative flex h-full flex-col bg-sunken">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="min-h-0 flex-1" role="group" aria-label={t.overview.modules.map}>
        <image href="/overview-world.svg" width={WIDTH} height={HEIGHT} aria-hidden="true" className="dark:brightness-[0.40]" />
        {markers(events).map(({ event, x, y }) => {
          const to = `${WORLD_PATH}?${EVENT_PARAM}=${encodeURIComponent(event.id)}`;
          return (
            <Link
              key={event.id}
              to={to}
              aria-label={event.title}
              className="group/marker outline-none"
              onClick={(click) => {
                if (click.button !== 0 || click.altKey || click.ctrlKey || click.metaKey || click.shiftKey) return;
                click.preventDefault();
                open('map', to);
              }}
            >
              <title>{event.title}</title>
              <circle cx={x} cy={y} r={13} className="fill-transparent" />
              <circle
                cx={x} cy={y} r={event.isBreaking ? 5 : 3.5}
                className={`stroke-surface group-hover/marker:stroke-ink group-focus-visible/marker:stroke-ink ${event.isBreaking ? 'fill-dear' : 'fill-accent-solid'}`}
                strokeWidth={1.5}
              />
            </Link>
          );
        })}
      </svg>
      <figcaption className="absolute bottom-1 left-2 text-[10px] text-muted">{t.world.mapCredit}</figcaption>
    </figure>
  );
}
