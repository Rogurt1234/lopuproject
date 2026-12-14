import { useMemo } from 'react';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import { asBBox, type LayerId, type MapPreset } from '../../api/types';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { Check, Group } from '../fields';
import { geometryPath, projector, shapes } from '../geo';
import { usePreferencesEditor } from '../PreferencesEditor';
import { localise } from '../../i18n/localise';

/** Legend swatches: muted atlas tones, one per layer; the map page uses the same ones. */
export const LAYER_SWATCH: Record<LayerId, string> = {
  earthquakes: '#a35a16',
  natural: '#5b7a2a',
  disasters: '#a23b3b',
  wildfires: '#c26a2b',
  'news-events': 'rgb(var(--accent))',
  conflict: '#7d4a5a',
  'weather-alerts': '#9a7b1c',
  flights: '#5a6472',
  ships: '#2f6f7a',
  cables: '#6b5a8e',
  energy: '#4a5560',
};

const WORLD: [number, number, number, number] = [-180, -60, 180, 80];
const WIDTH = 360;

export function MapStep() {
  const { t, lang } = useI18n();
  const { sections, change } = usePreferencesEditor();
  const catalog = useCatalog('map', api.mapCatalog);
  const world = useMemo(() => {
    const { project, height } = projector(WORLD, WIDTH);
    return { project, height, land: shapes().features.map((feature) => geometryPath(feature.geometry, project)).join('') };
  }, []);
  if (!sections) return null;
  if (catalog.isPending) return <SkeletonLines count={6} />;

  const map = sections.map;
  const presets = (catalog.data?.presets ?? []).filter((preset) => preset.id !== 'world');
  const name = (preset: MapPreset) => localise(preset, 'name', lang);

  const toggleRegion = (preset: MapPreset, on: boolean) => {
    const regions = on
      ? [...map.regionsOfInterest.filter((id) => id !== preset.id), preset.id]
      : map.regionsOfInterest.filter((id) => id !== preset.id);
    // The map opens on the first region followed, or the whole world when none is.
    const first = presets.find((item) => item.id === regions[0]);
    const all = catalog.data?.presets.find((item) => item.id === 'world');
    const view = first ?? all;
    change('map', { regionsOfInterest: regions, ...(view ? { defaultView: { bbox: view.bbox, zoom: view.zoom } } : {}) });
  };
  const toggleLayer = (id: LayerId, on: boolean) =>
    change('map', { layers: on ? [...map.layers.filter((item) => item !== id), id] : map.layers.filter((item) => item !== id) });

  const layers = catalog.data?.layers ?? [];
  const categories = [...new Set(layers.map((layer) => layer.category))];
  const selectedNames = presets.filter((preset) => map.regionsOfInterest.includes(preset.id)).map(name);

  return (
    <div className="space-y-6">
      <Group title={t.onboarding.map.regions}>
        <svg
          viewBox={`0 0 ${WIDTH} ${world.height.toFixed(0)}`}
          role="img"
          aria-label={t.onboarding.map.mapLabel(selectedNames.join(', ') || t.onboarding.done.none)}
          className="w-full max-w-md border border-rule bg-sunken"
        >
          <path d={world.land} className="fill-paper stroke-rule" strokeWidth={0.4} />
          {presets.map((preset) => {
            const box = asBBox(preset.bbox);
            if (!box) return null;
            const [west, south, east, north] = box;
            const [x1, y1] = world.project(west, north);
            const [x2, y2] = world.project(east, south);
            const on = map.regionsOfInterest.includes(preset.id);
            return (
              <rect
                key={preset.id}
                x={x1}
                y={y1}
                width={x2 - x1}
                height={y2 - y1}
                onClick={() => toggleRegion(preset, !on)}
                className={`cursor-pointer ${on ? 'fill-accent/20 stroke-accent' : 'fill-transparent stroke-muted/60 hover:fill-ink/5'}`}
                strokeWidth={on ? 1.5 : 0.8}
                strokeDasharray={on ? undefined : '3 2'}
              />
            );
          })}
        </svg>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {presets.map((preset) => (
            <li key={preset.id}>
              <Check checked={map.regionsOfInterest.includes(preset.id)} onChange={(on) => toggleRegion(preset, on)}>
                {name(preset)}
              </Check>
            </li>
          ))}
        </ul>
      </Group>

      <Group title={t.onboarding.map.layers}>
        <div className="grid gap-5 sm:grid-cols-2">
          {categories.map((category) => (
            <div key={category}>
              <p className="mb-1.5 text-sm text-muted">{t.onboarding.map.categories[category] ?? category}</p>
              <ul className="space-y-1.5">
                {layers
                  .filter((layer) => layer.category === category)
                  .map((layer) => (
                    <li key={layer.id}>
                      <Check
                        checked={layer.available && map.layers.includes(layer.id)}
                        disabled={!layer.available}
                        onChange={(on) => toggleLayer(layer.id, on)}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span aria-hidden="true" className="inline-block size-3 border border-ink/20" style={{ background: LAYER_SWATCH[layer.id] }} />
                          {localise(layer, 'name', lang)}
                        </span>
                        {!layer.available && <span className="block text-xs">{t.onboarding.map.unavailable}</span>}
                      </Check>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </Group>
    </div>
  );
}
