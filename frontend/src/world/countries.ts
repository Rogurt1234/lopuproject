import type { FeatureCollection, Geometry } from 'geojson';
import { numericToAlpha2 } from 'i18n-iso-countries';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';

export type CountryProps = { iso2: string; name: string };

/**
 * Natural Earth 1:110m country outlines (public domain, via world-atlas), keyed by ISO 3166-1 alpha-2
 * so a country an event is matched to can be outlined. Bundled with the globe chunk; no tile server.
 */
export function countryShapes(): FeatureCollection<Geometry, CountryProps> {
  return shapesFrom(world);
}

/** The same outlines from any world-atlas topology (the 1:50m one is loaded only where detail matters). */
export function shapesFrom(source: unknown): FeatureCollection<Geometry, CountryProps> {
  const topology = source as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const collection = feature(topology, topology.objects.countries);
  return {
    type: 'FeatureCollection',
    features: collection.features.map((item) => ({
      ...item,
      properties: {
        iso2: (item.id !== undefined && numericToAlpha2(String(item.id))) || '',
        name: item.properties.name,
      },
    })),
  };
}
