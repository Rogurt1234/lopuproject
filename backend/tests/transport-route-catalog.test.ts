import { afterEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { db } from '../src/db/client.js';
import { gtfsArchive } from '../src/services/daily/gtfs-archive.js';
import { importRouteCatalog, deleteRouteGeneration } from '../src/services/daily/route-catalog.js';
const generations: string[] = [];
it('uses a leading stop index for foreign-key lookups in the large departures table', async () => {
  const indexes = await db.$queryRaw<
    { indexdef: string }[]
  >`SELECT indexdef FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'TransitDeparture'`;
  expect(indexes.some((row) => row.indexdef.includes('USING btree ("stopId")'))).toBe(true);
});
afterEach(async () => {
  for (const generation of generations.splice(0)) await deleteRouteGeneration(generation);
  await db.transportStop.deleteMany({ where: { id: '938000' } });
});
it('groups duplicated Tallinn GTFS route labels into stable documented line IDs and stores real ordered shapes', async () => {
  const generation = randomUUID();
  generations.push(generation);
  const archive = await gtfsArchive(
    Buffer.from(
      zipSync(
        Object.fromEntries(
          Object.entries({
            'stops.txt':
              'stop_id,thoreb_id,stop_name,stop_lat,stop_lon\ns,938000,Test,59.43,24.75\n',
            'routes.txt':
              'route_id,route_short_name,route_type,route_color\nr1,38,3,0077FF\nr2,38,3,0077FF\nf,Boat,4,\n',
            'trips.txt':
              'route_id,trip_id,trip_headsign,direction_id,shape_id\nr1,t1,East,0,shape\nr2,t2,West,1,\nf,t3,Island,0,\n',
            'stop_times.txt':
              'trip_id,stop_id,stop_sequence,pickup_type\nt1,s,1,0\nt2,s,1,0\nt3,s,1,0\n',
            'shapes.txt':
              'shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence\nshape,59.44,24.76,2\nshape,59.43,24.75,1\n',
          }).map(([name, value]) => [name, strToU8(value)]),
        ),
      ),
    ),
  );
  try {
    await importRouteCatalog(archive, generation, 'tallinn-gtfs');
  } finally {
    archive.close();
  }
  const lines = await db.transitLine.findMany({ where: { generation } });
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({
    id: 'tal:bus:38',
    type: 'bus',
    color: '#0077FF',
    directions: [
      { id: '0', headsign: 'East' },
      { id: '1', headsign: 'West' },
    ],
  });
  expect(await db.transitLineStop.count({ where: { generation } })).toBe(2);
  expect((await db.transitShape.findFirstOrThrow({ where: { generation } })).coordinates).toEqual([
    [24.75, 59.43],
    [24.76, 59.44],
  ]);
  expect(await db.transitFeed.findFirst({ where: { generation } })).toBeNull();
});
