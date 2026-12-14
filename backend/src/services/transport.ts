import { z } from 'zod';
import { DateTime } from 'luxon';
import { unzipSync, strFromU8 } from 'fflate';
import { parse } from 'csv-parse/sync';
import { db } from '../db/client.js';
import { cached, singleFlight } from './cache.js';
import { fetchBytes, fetchText } from '../lib/http.js';
import { ZONE } from '../lib/time.js';
import { AppError } from '../lib/errors.js';
import {
  nationalDepartures,
  transitStatus,
  activePassengerStops,
} from './daily/national-transit.js';
export { stopIdSchema } from '../validation.js';
const stopSchema = z.object({
  id: z.string(),
  name: z.string(),
  lat: z.number(),
  lon: z.number(),
  code: z.string().nullable(),
});
type Stop = z.infer<typeof stopSchema>;
type SearchStop = { row: Stop; name: string; code: string };
const searchText = (value: string) => value.normalize('NFC').trim().toLocaleLowerCase('et');
const searchStop = (row: Stop): SearchStop => ({
  row,
  name: searchText(row.name),
  code: searchText(row.code ?? ''),
});
function rankedStops(rows: SearchStop[], value: string) {
  const query = searchText(value);
  if (!query) return rows.slice(0, 50).map(({ row }) => row);
  const exact: Stop[] = [],
    prefix: Stop[] = [],
    other: Stop[] = [];
  for (const { row, name, code } of rows) {
    if (name === query) exact.push(row);
    else if (name.startsWith(query)) prefix.push(row);
    else if (name.includes(query) || code.includes(query)) other.push(row);
  }
  return [...exact, ...prefix, ...other].slice(0, 50);
}
export function parseGtfsStops(bytes: Uint8Array) {
  const files = unzipSync(bytes, {
    filter: (file) => file.name === 'stops.txt' && file.originalSize < 10_000_000,
  });
  const content = files['stops.txt'];
  if (!content) throw new Error('GTFS stops missing');
  const rows: z.infer<typeof stopSchema>[] = [];
  const raw: unknown = parse(strFromU8(content), {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  });
  for (const value of z.array(z.record(z.string(), z.string())).parse(raw)) {
    if (!value.thoreb_id) continue;
    rows.push(
      stopSchema.parse({
        id: value.thoreb_id,
        name: value.stop_name,
        lat: Number(value.stop_lat),
        lon: Number(value.stop_lon),
        code: value.stop_code || null,
      }),
    );
  }
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}
export async function tallinnStops(q: string) {
  const result = await cached(
    'transport:stops',
    24 * 3600_000,
    z.object({ count: z.number() }).parse,
    async () => {
      const rows = parseGtfsStops(await fetchBytes('https://transport.tallinn.ee/data/gtfs.zip'));
      if (!rows.length) throw new Error('GTFS stop list empty');
      for (let offset = 0; offset < rows.length; offset += 100)
        await db.$transaction(
          rows.slice(offset, offset + 100).map((row) =>
            db.transportStop.upsert({
              where: { id: row.id },
              create: row,
              update: { name: row.name, lat: row.lat, lon: row.lon, code: row.code },
            }),
          ),
        );
      return { count: rows.length };
    },
  );
  const rows = await db.transportStop.findMany({ orderBy: { name: 'asc' } });
  return {
    stops: rankedStops(rows.map(searchStop), q),
    updatedAt: result.updatedAt,
    stale: result.stale,
  };
}
let stopSearchSnapshot:
  | {
      passengerStops: Set<string>;
      expiresAt: number;
      rows: SearchStop[];
    }
  | undefined;
export async function transportStops(q: string) {
  const status = await transitStatus();
  if (!status.feed.importedAt) return tallinnStops(q);
  const passengerStops = await activePassengerStops();
  const rows =
    stopSearchSnapshot?.passengerStops === passengerStops &&
    stopSearchSnapshot.expiresAt > Date.now()
      ? stopSearchSnapshot.rows
      : await singleFlight('transport-stop-search:' + status.feed.importedAt, async () => {
          const stored = await db.transportStop.findMany({ orderBy: { name: 'asc' } }),
            rows = stored
              .filter((row) => !row.id.startsWith('gtfs:') || passengerStops.has(row.id))
              .map(searchStop);
          stopSearchSnapshot = { passengerStops, expiresAt: Date.now() + 300000, rows };
          return rows;
        });
  return {
    stops: rankedStops(rows, q),
    updatedAt: status.updatedAt,
    stale: status.stale || !status.available,
  };
}
export async function warmTransportSearch() {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport', {});
  return transportStops('');
}
export function transportTime(seconds: number, clock: number, now = DateTime.now().setZone(ZONE)) {
  const explicitDays = Math.floor(seconds / 86400);
  const days = explicitDays + (explicitDays === 0 && seconds % 86400 < clock - 6 * 3600 ? 1 : 0),
    wall = ((seconds % 86400) + 86400) % 86400,
    date = now.plus({ days });
  const value = DateTime.fromObject(
    {
      year: date.year,
      month: date.month,
      day: date.day,
      hour: Math.floor(wall / 3600),
      minute: Math.floor((wall % 3600) / 60),
      second: wall % 60,
    },
    { zone: ZONE },
  );
  return value
    .getPossibleOffsets()
    .sort(
      (a, b) => Math.abs(a.toMillis() - now.toMillis()) - Math.abs(b.toMillis() - now.toMillis()),
    )[0]!
    .toUTC()
    .toISO()!;
}
export function parseDepartures(text: string, now = DateTime.now().setZone(ZONE)) {
  const lines = text.trim().split(/\r?\n/),
    clock = Number(lines[0]?.split(',')[4]);
  if (!Number.isFinite(clock)) throw new Error('Invalid SIRI header');
  return lines
    .slice(1)
    .flatMap((line) => {
      const [mode, route, expected, schedule, destination] = line.split(',');
      if (!['bus', 'tram', 'trol', 'train'].includes(mode ?? '')) return [];
      const e = Number(expected),
        s = Number(schedule);
      if (!Number.isFinite(e) || !Number.isFinite(s) || e < 0 || s < 0 || !route || !destination)
        return [];
      const expectedAt = transportTime(e, clock, now),
        scheduledAt = transportTime(s, clock, now);
      if (Date.parse(expectedAt) < now.toMillis() - 60_000) return [];
      return [
        {
          route,
          mode: mode!,
          destination,
          scheduledAt,
          expectedAt,
          delaySeconds: (Date.parse(expectedAt) - Date.parse(scheduledAt)) / 1000,
          realtime: e !== s,
        },
      ];
    })
    .sort((a, b) => a.expectedAt.localeCompare(b.expectedAt))
    .slice(0, 300);
}
const departureSchema = z.object({
  route: z.string(),
  mode: z.string(),
  destination: z.string(),
  scheduledAt: z.string(),
  expectedAt: z.string(),
  delaySeconds: z.number(),
  realtime: z.boolean(),
});
export async function transportDepartures(stopId: string) {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport');
  if (stopId.startsWith('gtfs:')) return nationalDepartures(stopId);
  if (!(await db.transportStop.findUnique({ where: { id: stopId } }))) await tallinnStops('');
  const stop = await db.transportStop.findUnique({ where: { id: stopId } });
  if (!stop) throw new AppError(404, 'STOP_NOT_FOUND', 'Unknown stop.');
  const result = await cached(
    `transport:departures:${stopId}`,
    15_000,
    z.array(departureSchema).parse,
    async () =>
      parseDepartures(
        await fetchText(
          `https://transport.tallinn.ee/siri-stop-departures.php?stopid=${encodeURIComponent(stopId)}`,
        ),
      ),
  );
  return { stop, departures: result.data, updatedAt: result.updatedAt, stale: result.stale };
}
