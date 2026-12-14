import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEvents } from '../api/queries';
import type { WorldEvent } from '../api/types';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { FilterChips } from '../panels/news/FilterChips';
import { Briefing } from '../world/Briefing';
import { categoryLabel } from '../world/category';
import { EventList } from '../world/EventList';
import { regionOf, WORLD_REGIONS, type WorldRegion } from '../world/regions';
import { Globe, type CameraTarget } from '../world/Globe';
import { EVENT_PARAM, useJustIn } from '../world/JustIn';

/** Countries an event is confidently matched to get an outline; weak matches would mislead. */
export function outlinedCountries(event: WorldEvent | null): string[] {
  if (!event) return [];
  return event.countries.filter((country) => country.confidence >= 0.5).slice(0, 3).map((country) => country.iso2);
}

export default function WorldPage() {
  const { t } = useI18n();
  const events = useEvents();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get(EVENT_PARAM);
  const [category, setCategory] = useState<string>();
  const [region, setRegion] = useState<WorldRegion>();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [camera, setCamera] = useState<CameraTarget | null>(null);
  const [listening, setListening] = useState(false);
  const justIn = useJustIn();

  const all = useMemo(() => events.data?.events ?? [], [events.data]);
  const shown = all.filter(
    (event) => (!category || event.category === category) && (!region || regionOf(event.location.lat, event.location.lon) === region),
  );
  const selected = all.find((event) => event.id === selectedId) ?? null;
  const categories = [...new Set(all.map((event) => event.category))];

  const select = useCallback(
    (event: WorldEvent, origin: 'click' | 'stream') => {
      if (origin === 'click') justIn.show(event, 'click');
      setParams({ [EVENT_PARAM]: event.id }, { replace: params.has(EVENT_PARAM) });
    },
    [justIn, params, setParams],
  );

  // A breaking event from the stream takes over the globe, silently: sound always needs a click.
  const incoming = justIn.item;
  useEffect(() => {
    if (incoming?.origin !== 'stream') return;
    setListening(false);
    select(incoming.event, 'stream');
    // React to a new item only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming?.key]);

  const close = () => setParams({}, { replace: true });

  const list = (dense: boolean) => (
    <QueryView query={events} skeleton={<SkeletonLines count={8} />}>
      {(data) => (
        <>
          <div className="mb-2">
            <FilterChips
              label={t.world.regionFilter}
              allLabel={t.world.allRegions}
              options={WORLD_REGIONS.map((id) => ({ id, label: t.world.regions[id] }))}
              value={region}
              onChange={(value) => setRegion(WORLD_REGIONS.find((id) => id === value))}
            />
          </div>
          {categories.length > 1 && (
            <div className="mb-3">
              <FilterChips
                label={t.world.categoryFilter}
                allLabel={t.world.allCategories}
                options={categories.map((id) => ({ id, label: categoryLabel(id, t) }))}
                value={category}
                onChange={setCategory}
              />
            </div>
          )}
          {shown.length === 0 ? (
            <p className="py-4 text-sm text-muted">{all.length === 0 ? t.world.empty : t.world.emptyFilter}</p>
          ) : (
            <EventList
              events={shown}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onHover={setHoveredId}
              onSelect={(event) => select(event, 'click')}
              dense={dense}
            />
          )}
          <div className="mt-3">
            <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
          </div>
        </>
      )}
    </QueryView>
  );

  return (
    <>
      <PageHeader title={t.world.title} lead={t.world.lead} />
      <div className="grid grid-cols-1 gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:grid-rows-[auto_1fr]">
        <Globe
          events={shown}
          selectedId={selectedId}
          hoveredId={hoveredId}
          camera={camera}
          highlightIso2={outlinedCountries(selected)}
          onSelect={(id) => {
            const event = all.find((item) => item.id === id);
            if (event) select(event, 'click');
          }}
          onHover={setHoveredId}
          className="h-[56vh] min-h-[300px] w-full lg:col-start-1 lg:row-start-1 lg:h-[600px] lg:max-h-none"
        />
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {selected ? (
            <Briefing
              key={selected.id}
              event={selected}
              listening={listening}
              onListeningChange={setListening}
              onCamera={setCamera}
              onClose={close}
            />
          ) : (
            <section aria-labelledby="events-heading">
              <h2 id="events-heading" className="border-b border-rule pb-2 font-serif text-lg font-semibold">
                {t.world.listTitle}
              </h2>
              {list(false)}
            </section>
          )}
        </aside>
        {selected && (
          <section aria-labelledby="events-heading" className="min-w-0 lg:col-start-1 lg:row-start-2">
            <h2 id="events-heading" className="border-b border-rule pb-2 font-serif text-lg font-semibold">
              {t.world.listTitle}
            </h2>
            {list(true)}
          </section>
        )}
      </div>
    </>
  );
}
