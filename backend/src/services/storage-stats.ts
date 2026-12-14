import { stat } from 'node:fs/promises';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { storageFiles, storageStats } from '../api/storage.js';
import { basemapFile } from './basemap.js';
import { publisherImageBytes } from './media-retention.js';

const day = 86400000;
const tableList = z.array(z.object({ name: z.string(), bytes: z.number().safe().nonnegative() }));
const fileBytes = (file: string) =>
  stat(file).then(
    (value) => (value.isFile() ? value.size : 0),
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return 0;
      throw error;
    },
  );
type Files = z.infer<typeof storageFiles>;
const totals = (f: Files) =>
  f.worldPmtilesBytes + f.estoniaPmtilesBytes + f.gtfsZipDiskBytes + f.imageCacheBytes;

async function measureStorage() {
  const [worldPmtilesBytes, estoniaPmtilesBytes, imageCacheBytes, feed, database, tables] =
    await Promise.all([
      fileBytes(basemapFile),
      fileBytes(config.ESTONIA_BASEMAP_PATH),
      publisherImageBytes(),
      db.transitFeed.findUnique({ where: { id: 'national-gtfs' }, select: { sourceBytes: true } }),
      db.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database()) AS bytes`,
      db.$queryRaw<{ name: string; bytes: bigint }[]>`
      SELECT relname AS name, pg_total_relation_size(oid) AS bytes FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' ORDER BY relname`,
    ]);
  return {
    files: {
      worldPmtilesBytes,
      estoniaPmtilesBytes,
      gtfsZipDiskBytes: 0,
      gtfsSourceZipBytes: feed?.sourceBytes ?? null,
      imageCacheBytes,
    },
    postgresBytes: database[0]!.bytes,
    tables: tables.map((row) => ({ name: row.name, bytes: Number(row.bytes) })),
  };
}

export async function recordStorageSnapshot(now = new Date()) {
  const date = new Date(now.toISOString().slice(0, 10));
  const data = { ...(await measureStorage()), measuredAt: now };
  await db.$transaction([
    db.storageSample.upsert({ where: { date }, create: { date, ...data }, update: data }),
    db.storageSample.deleteMany({ where: { date: { lt: new Date(+date - 35 * day) } } }),
  ]);
}

export async function readStorageStats(now = new Date()) {
  const [current, baseline] = await Promise.all([
    measureStorage(),
    db.storageSample.findFirst({
      where: { measuredAt: { lte: new Date(+now - 7 * day) } },
      orderBy: { measuredAt: 'desc' },
    }),
  ]);
  const known = new Map(
    (baseline ? tableList.parse(baseline.tables) : []).map((row) => [row.name, row.bytes]),
  );
  const priorFiles = baseline ? storageFiles.parse(baseline.files) : null;
  return storageStats.parse({
    measuredAt: now.toISOString(),
    files: current.files,
    postgres: {
      totalBytes: Number(current.postgresBytes),
      tables: current.tables.map((row) => ({
        ...row,
        weeklyGrowthBytes: known.has(row.name) ? row.bytes - known.get(row.name)! : null,
      })),
    },
    weeklyGrowth: {
      baselineAt: baseline?.measuredAt.toISOString() ?? null,
      postgresBytes: baseline ? Number(current.postgresBytes - baseline.postgresBytes) : null,
      filesBytes: priorFiles ? totals(current.files) - totals(priorFiles) : null,
      imageCacheBytes: priorFiles
        ? current.files.imageCacheBytes - priorFiles.imageCacheBytes
        : null,
    },
  });
}
