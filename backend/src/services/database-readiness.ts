import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { db } from '../db/client.js';
import { within } from '../lib/deadline.js';
import { singleFlight } from './cache.js';

export const databaseReadiness = { reason: 'starting', checkedAt: null as string | null };
const migrationHashes = new Map<string, { signature: string; hash: string }>();
async function migrationHash(url: URL) {
  const metadata = await stat(url),
    signature = [metadata.size, metadata.mtimeMs, metadata.ctimeMs].join(':');
  const previous = migrationHashes.get(url.href);
  if (previous?.signature === signature) return previous.hash;
  const hash = createHash('sha256')
    .update(await readFile(url))
    .digest('hex');
  if (migrationHashes.size >= 4096) migrationHashes.clear();
  migrationHashes.set(url.href, { signature, hash });
  return hash;
}
export async function checkDatabaseReadiness() {
  return singleFlight('database-readiness', async () => {
    try {
      await within(
        singleFlight('database-readiness-work', async () => {
          await db.$queryRaw`SELECT 1`;
          const folder = new URL('../../prisma/migrations/', import.meta.url);
          const base = await readdir(folder)
            .then(() => folder)
            .catch(() => new URL('../../../prisma/migrations/', import.meta.url));
          const expected = (await readdir(base)).filter((name) => /^\d{14}_/.test(name));
          const rows = await db.$queryRaw<
            {
              migration_name: string;
              checksum: string;
              finished_at: unknown;
              rolled_back_at: unknown;
            }[]
          >`SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations"`;
          const migrations = expected.map((name) => {
            const row = rows.find(
              (row) =>
                row.migration_name === name &&
                row.finished_at !== null &&
                row.rolled_back_at === null,
            );
            if (!row) throw new Error('MIGRATIONS_PENDING');
            return { name, row };
          });
          await Promise.all(
            migrations.map(async ({ name, row }) => {
              if (row.checksum !== (await migrationHash(new URL(name + '/migration.sql', base))))
                throw new Error('MIGRATIONS_PENDING');
            }),
          );
          if (rows.some((row) => row.finished_at === null && row.rolled_back_at === null))
            throw new Error('MIGRATIONS_PENDING');
        }),
        2500,
      );
      databaseReadiness.reason = 'ok';
      return true;
    } catch (error) {
      databaseReadiness.reason =
        error instanceof Error && error.message === 'MIGRATIONS_PENDING'
          ? error.message
          : 'DATABASE_UNAVAILABLE';
      return false;
    } finally {
      databaseReadiness.checkedAt = new Date().toISOString();
    }
  });
}
