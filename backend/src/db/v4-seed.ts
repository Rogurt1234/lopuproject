import { Prisma } from '@prisma/client';
import { db } from './client.js';
import { databaseWrite } from './write.js';
import { saveObservations, type Observation } from '../services/maps/store.js';
import { seedSources, recordSource } from '../services/maps/sources.js';
import { historicalIncidents } from '../services/maps/baltic.js';
import type { Geometry, LayerId } from '../api/v4-types.js';
const referenceDate = new Date('2026-11-30T00:00:00Z');
const points: Record<string, [number, number]> = {
  harku: [24.5826355, 59.385532],
  pussi: [27.0445204, 59.3609844],
  espoo: [24.6559808, 60.2049651],
  anttila: [25.661997, 60.3944372],
  paldiski: [24.0801736, 59.349089],
  inkoo: [24.0042086, 60.0461105],
  tallinn: [24.7536, 59.437],
  helsinki: [24.9384, 60.1699],
};
function reference(
  id: string,
  title: string,
  geometry: Geometry,
  sourceUrl: string,
  data: Record<string, unknown>,
  countries: string[],
): Observation {
  return {
    externalId: id,
    title,
    geometry,
    severity: 0,
    startedAt: new Date(0),
    updatedAt: referenceDate,
    source: 'infrastructure',
    sourceUrl,
    countries,
    data: {
      reference: true,
      geometryAccuracy: 'schematic-regional-marker',
      ...data,
      attribution:
        'Operator reference facts; © OpenStreetMap contributors, ODbL 1.0; regional schematic, not surveyed infrastructure geometry',
    },
  };
}
export async function seedMapReference() {
  await seedSources();
  const version = 'system:map-reference:2026-11-30:4';
  if (await db.apiCache.findUnique({ where: { key: version } })) return;
  await databaseWrite(() =>
    db.geoEvent.deleteMany({
      where: {
        layer: 'energy',
        externalId: {
          in: [
            'interconnector:elisa-ee-fi-1',
            'interconnector:elisa-ee-fi-2',
            'interconnector:balticconnector',
          ],
        },
      },
    }),
  );
  const cables: Observation[] = [];
  for (const [id, title, a, b, url, kind] of [
    ['estlink-1', 'Estlink 1', 'harku', 'espoo', 'https://www.elering.ee/en/estlink-1', 'power'],
    ['estlink-2', 'Estlink 2', 'pussi', 'anttila', 'https://www.elering.ee/en/estlink-2', 'power'],
    [
      'balticconnector',
      'Balticconnector',
      'paldiski',
      'inkoo',
      'https://gasgrid.fi/en/bulletins/balticconnector-in-commercial-use-from-monday-22-april-onwards/',
      'pipeline',
    ],
    [
      'elisa-ee-fi-1',
      'Elisa EE–FI telecom connection 1',
      'tallinn',
      'helsinki',
      'https://elisa.com/corporate/news-room/press-releases/elisa-has-faults-with-submarine-cable-connections-in-the-gulf-of-finland/84676892861831/',
      'telecom',
    ],
    [
      'elisa-ee-fi-2',
      'Elisa EE–FI telecom connection 2',
      'tallinn',
      'helsinki',
      'https://elisa.com/corporate/news-room/press-releases/elisa-has-faults-with-submarine-cable-connections-in-the-gulf-of-finland/84676892861831/',
      'telecom',
    ],
  ]) {
    cables.push(
      reference(
        id!,
        title!,
        { type: 'LineString', coordinates: [points[a!]!, points[b!]!] },
        url!,
        { kind, schematic: true, terminals: [a, b] },
        ['EE', 'FI'],
      ),
    );
    for (const [terminal, iso2] of [
      [a, 'EE'],
      [b, 'FI'],
    ])
      cables.push(
        reference(
          `${id}:${terminal}`,
          `${title}: ${terminal} region`,
          { type: 'Point', coordinates: points[terminal!]! },
          url!,
          { kind: 'landing-region', assetId: id, terminal, schematic: true },
          [iso2!],
        ),
      );
  }
  const energy: Observation[] = [
    reference(
      'auvere',
      'Auvere power plant',
      { type: 'Point', coordinates: [27.8954238, 59.2700616] },
      'https://www.openstreetmap.org/way/249060938',
      { kind: 'power-plant', geometryAccuracy: 'building-reference' },
      ['EE'],
    ),
    reference(
      'riga-tec2',
      'Riga TEC-2',
      { type: 'Point', coordinates: [24.2746586, 56.9176865] },
      'https://www.openstreetmap.org/relation/15743046',
      { kind: 'power-plant', geometryAccuracy: 'site-reference' },
      ['LV'],
    ),
    reference(
      'elektrenai',
      'Elektrėnai generating complex — town region',
      { type: 'Point', coordinates: [24.6708398, 54.786657] },
      'https://ignitisgamyba.lt/site/kontaktai/administracija/67',
      {
        kind: 'power-plant',
        coordinateSourceUrl: 'https://www.openstreetmap.org/relation/2635874',
      },
      ['LT'],
    ),
  ];
  for (const [id, name, country, osm] of [
    ['harku', 'Harku substation — Harku region', 'EE', '352611'],
    ['pussi', 'Püssi substation — Püssi region', 'EE', '352120'],
    ['espoo', 'Espoo substation — Espoo region', 'FI', '36097'],
    ['anttila', 'Anttila substation — Porvoo region', 'FI', '37197'],
  ])
    energy.push(
      reference(
        id!,
        name!,
        { type: 'Point', coordinates: points[id!]! },
        id === 'harku' || id === 'espoo'
          ? 'https://www.elering.ee/en/estlink-1'
          : 'https://www.elering.ee/en/estlink-2',
        {
          kind: 'substation',
          coordinateSourceUrl: `https://www.openstreetmap.org/relation/${osm}`,
        },
        [country!],
      ),
    );
  for (const item of cables.filter(
    (row) => row.geometry.type === 'LineString' && row.data.kind === 'power',
  ))
    energy.push({
      ...item,
      externalId: `interconnector:${item.externalId}`,
      data: { ...item.data, kind: 'interconnector' },
    });
  for (const [layer, rows] of [
    ['cables', cables],
    ['energy', energy],
  ] as [LayerId, Observation[]][])
    await saveObservations(layer, rows);
  for (const item of historicalIncidents) {
    const values = {
      title: item.title,
      assetIds: item.assetIds,
      startedAt: new Date(item.startedAt),
      endedAt: item.endedAt ? new Date(item.endedAt) : null,
      severity: item.severity,
      source: item.source,
      sourceUrl: item.sourceUrl,
      location: item.location as Prisma.InputJsonValue,
    };
    await databaseWrite(() =>
      db.balticIncident.upsert({
        where: { id: item.id },
        create: { id: item.id, ...values },
        update: values,
      }),
    );
  }
  await recordSource('infrastructure', true);
  await recordSource('country-reference', true);
  await databaseWrite(() =>
    db.apiCache.upsert({
      where: { key: version },
      create: {
        key: version,
        payload: { version },
        fetchedAt: referenceDate,
        expiresAt: new Date('2099-01-01'),
      },
      update: {},
    }),
  );
}
