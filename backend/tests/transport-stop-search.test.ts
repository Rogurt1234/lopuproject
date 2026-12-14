import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { activePassengerStops } from '../src/services/daily/national-transit.js';
import { transportStops } from '../src/services/transport.js';
const generation = 'stop-search-' + randomUUID(),
  ids = ['bus', 'train', 'ferry'].map((type) => 'gtfs:' + generation + ':' + type);
let previous: Awaited<ReturnType<typeof db.transitFeed.findUnique>>;
beforeAll(async () => {
  previous = await db.transitFeed.findUnique({ where: { id: 'national-gtfs' } });
  const now = new Date(),
    value = {
      generation,
      importedAt: now,
      coverageFrom: new Date(+now - 86400000),
      coverageTo: new Date(+now + 86400000),
      stopCount: 3,
      departureCount: 0,
      origin: 'real',
    };
  await db.transitFeed.upsert({
    where: { id: 'national-gtfs' },
    create: { id: 'national-gtfs', ...value },
    update: value,
  });
  for (const [index, id] of ids.entries())
    await db.transportStop.create({
      data: { id, name: 'Search probe ' + index, lat: 59, lon: 24, code: null },
    });
  await db.transitLineStop.createMany({
    data: [
      { generation, lineId: 'bus', stopId: ids[0]!, directionId: '0' },
      { generation, lineId: 'bus', stopId: ids[0]!, directionId: '1' },
      { generation, lineId: 'train', stopId: ids[1]!, directionId: '0' },
    ],
  });
});
afterAll(async () => {
  await db.transitLineStop.deleteMany({ where: { generation } });
  await db.transportStop.deleteMany({ where: { id: { in: ids } } });
  if (previous) {
    const { id, ...data } = previous;
    await db.transitFeed.update({ where: { id }, data });
  } else await db.transitFeed.delete({ where: { id: 'national-gtfs' } });
  await db.$disconnect();
});
it('uses grouped passenger route membership instead of fetching every departure to deduplicate it', async () => {
  const departures = vi.spyOn(db.transitDeparture, 'findMany');
  try {
    const stops = await activePassengerStops();
    expect([...stops].sort()).toEqual(ids.slice(0, 2).sort());
    expect(departures).not.toHaveBeenCalled();
  } finally {
    departures.mockRestore();
  }
});
it('keeps ferries out of stop search while retaining bus and train stops', async () => {
  const value = await transportStops('Search probe');
  expect(value.stops.map((row) => row.id).sort()).toEqual(ids.slice(0, 2).sort());
});
it('does not expose a catalogue marked as test data', async () => {
  const where = { id: 'national-gtfs' };
  await db.transitFeed.update({ where, data: { origin: 'fixture' } });
  try {
    expect((await activePassengerStops()).size).toBe(0);
  } finally {
    await db.transitFeed.update({ where, data: { origin: 'real' } });
  }
});
it('serves repeated Unicode stop searches without reading the full stop table again', async () => {
  await transportStops('Search probe');
  const reads = vi.spyOn(db.transportStop, 'findMany');
  try {
    expect((await transportStops('SEARCH PROBE')).stops).toHaveLength(2);
    await transportStops('no matching stop');
    expect(reads).not.toHaveBeenCalled();
  } finally {
    reads.mockRestore();
  }
});
