import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v38-transport.json' with { type: 'json' };
export async function loadTransportFixtures(origin: 'real' | 'fixture' = 'fixture') {
  if (config.NODE_ENV !== 'test') throw new Error('Transport fixtures require explicit mock mode');
  const generation = 'fixture-tallinn-v38',
    now = new Date();
  for (const stop of fixture.operations['GET /transport/stops/nearby'].response.stops) {
    for (const line of stop.lines) {
      const { id, ...value } = line;
      await db.transitLine.upsert({
        where: { generation_id: { generation, id } },
        create: { generation, id, feedId: 'tallinn-gtfs', ...value },
        update: value,
      });
      for (const direction of line.directions) {
        const key = { generation, lineId: id, stopId: stop.id, directionId: direction.id };
        await db.transitLineStop.upsert({
          where: { generation_lineId_stopId_directionId: key },
          create: key,
          update: {},
        });
      }
    }
  }
  const data = {
    generation,
    importedAt: now,
    coverageFrom: now,
    coverageTo: new Date(+now + 86400000),
    stopCount: 1,
    departureCount: 0,
    origin,
  };
  await db.transitFeed.upsert({
    where: { id: 'tallinn-gtfs' },
    create: { id: 'tallinn-gtfs', ...data },
    update: data,
  });
}
