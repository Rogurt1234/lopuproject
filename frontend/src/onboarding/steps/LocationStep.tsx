import { LocateFixed } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { api } from '../../api/endpoints';
import { useCities } from '../../api/queries';
import type { Geometry } from 'geojson';
import type { City } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { geometryPath, loadEstonia, projector } from '../geo';
import { usePreferencesEditor } from '../PreferencesEditor';

const MAP_WIDTH = 220;

export function LocationStep() {
  const { t, fmt } = useI18n();
  const id = useId();
  const { sections, change } = usePreferencesEditor();
  const cities = useCities();
  const [query, setQuery] = useState('');
  const [geo, setGeo] = useState<{ state: 'idle' | 'locating' | 'failed' } | { state: 'found'; city: string; km: number }>({
    state: 'idle',
  });
  if (!sections) return null;

  const all = cities.data?.cities ?? [];
  const needle = query.trim().toLocaleLowerCase();
  const shown = needle ? all.filter((city) => city.name.toLocaleLowerCase().includes(needle)) : all;
  const selected = all.find((city) => city.id === sections.location.cityId);

  const pick = (city: City) => change('location', { cityId: city.id, lat: city.lat, lon: city.lon, useGeolocation: false });

  const locate = () => {
    if (!('geolocation' in navigator)) return setGeo({ state: 'failed' });
    setGeo({ state: 'locating' });
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          // Only the nearest supported city is kept; the raw coordinates are not saved.
          const nearest = await api.nearestCity(position.coords.latitude, position.coords.longitude);
          change('location', {
            cityId: nearest.city.id,
            lat: nearest.city.lat,
            lon: nearest.city.lon,
            timezone: nearest.timezone,
            useGeolocation: false,
          });
          setGeo({ state: 'found', city: nearest.city.name, km: nearest.distanceKm });
        } catch {
          setGeo({ state: 'failed' });
        }
      },
      () => setGeo({ state: 'failed' }),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  };

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0 space-y-4">
        <div>
          <button type="button" className="button-quiet h-10" onClick={locate} disabled={geo.state === 'locating'}>
            <LocateFixed aria-hidden="true" className="size-4" />
            {geo.state === 'locating' ? t.onboarding.location.locating : t.onboarding.location.useMine}
          </button>
          <p className="mt-1.5 text-xs text-muted">{t.onboarding.location.geoNote}</p>
          <p aria-live="polite" className="mt-1 text-sm">
            {geo.state === 'failed' && <span className="text-dear">{t.onboarding.location.geoFailed}</span>}
            {geo.state === 'found' && t.onboarding.location.geoFound(geo.city, fmt.number(geo.km, 0, 1))}
          </p>
        </div>
        <div>
          <label htmlFor={`${id}-search`} className="mb-1.5 block text-sm font-medium">
            {t.onboarding.location.search}
          </label>
          <input
            id={`${id}-search`}
            type="search"
            className="field max-w-xs"
            value={query}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          <fieldset className="mt-3">
            <legend className="sr-only">{t.settings.city}</legend>
            {shown.length === 0 ? (
              <p className="text-sm text-muted">{t.onboarding.location.noCities}</p>
            ) : (
              <ul className="grid max-h-64 grid-cols-2 gap-x-4 overflow-y-auto border-y border-rule py-2 sm:grid-cols-3">
                {shown.map((city) => (
                  <li key={city.id}>
                    <label className="flex items-center gap-2 py-1">
                      <input
                        type="radio"
                        name={`${id}-city`}
                        className="size-4 accent-[rgb(var(--accent))]"
                        checked={city.id === sections.location.cityId}
                        onChange={() => pick(city)}
                      />
                      {city.name}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </div>
      </div>
      {selected && <EstoniaPin city={selected} />}
    </div>
  );
}

/** A small map of Estonia with the chosen city pinned; drawn from the bundled Natural Earth outline. */
function EstoniaPin({ city }: { city: City }) {
  const { t } = useI18n();
  const [outline, setOutline] = useState<Geometry | null>(null);
  useEffect(() => {
    let current = true;
    void loadEstonia().then((geometry) => current && setOutline(geometry));
    return () => {
      current = false;
    };
  }, []);
  const map = useMemo(() => {
    const { project, height } = projector([21.6, 57.4, 28.4, 59.8], MAP_WIDTH);
    return { project, height, path: outline ? geometryPath(outline, project) : '' };
  }, [outline]);
  const [x, y] = map.project(city.lon, city.lat);
  return (
    <figure className="w-[220px] self-start">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${map.height.toFixed(0)}`}
        width={MAP_WIDTH}
        role="img"
        aria-label={t.onboarding.location.mapLabel(city.name)}
        className="border border-rule bg-sunken"
      >
        <path d={map.path} className="fill-paper stroke-muted" strokeWidth={0.8} />
        <circle cx={x} cy={y} r={4} className="fill-accent stroke-paper" strokeWidth={1.5} />
      </svg>
      <figcaption className="mt-1 text-sm font-medium">{city.name}</figcaption>
    </figure>
  );
}
