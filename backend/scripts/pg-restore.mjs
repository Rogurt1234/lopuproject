import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { connection, pgTool, checksum } from './postgres-tools.mjs';
const file = process.argv[2];
if (!file || !process.argv.includes('--confirm-empty'))
  throw new Error(
    'Usage: restore.sh archive.dump --confirm-empty; set RESTORE_DATABASE_URL to an empty target database',
  );
const target = connection(process.env.RESTORE_DATABASE_URL),
  resolved = path.resolve(file),
  manifest = JSON.parse(await readFile(resolved + '.json', 'utf8'));
if (
  !Number.isFinite((await stat(resolved)).size) ||
  manifest.file !== path.basename(resolved) ||
  manifest.format !== 'postgres-custom' ||
  !/^[a-f0-9]{64}$/.test(manifest.sha256) ||
  (await checksum(resolved)) !== manifest.sha256
)
  throw new Error('Backup checksum or manifest validation failed');
const count = await pgTool(
  'psql',
  [
    '-X',
    '--no-password',
    '-A',
    '-t',
    '--set=ON_ERROR_STOP=1',
    "--command=SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S','f');",
  ],
  target,
);
if (count !== '0') throw new Error('Restore refused: the target database is not empty');
await pgTool(
  'pg_restore',
  [
    '--no-owner',
    '--no-acl',
    '--exit-on-error',
    '--single-transaction',
    '--dbname=' + target.PGDATABASE,
    resolved,
  ],
  target,
);
console.log(
  JSON.stringify({ restored: manifest.file, sha256: manifest.sha256, database: target.PGDATABASE }),
);
