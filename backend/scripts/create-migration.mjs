import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const name = process.argv[2];
if (!/^\d{14}_[a-z0-9_]+$/.test(name ?? '')) throw new Error('Pass timestamp_name');
const fromSchema = process.argv
  .slice(3)
  .find((value) => value.startsWith('--from-schema='))
  ?.slice('--from-schema='.length);
if (
  await access('prisma/migrations/' + name).then(
    () => true,
    () => false,
  )
)
  throw new Error('Migration already exists; never overwrite a migration or its checksum.');
const pending = spawnSync('git', ['status', '--porcelain', '--', 'prisma/migrations'], {
  encoding: 'utf8',
});
if (pending.status) throw new Error(pending.stderr);
if (pending.stdout.trim() && !fromSchema)
  throw new Error(
    'Uncommitted migrations exist. Commit them first, or pass --from-schema=PATH to the exact preceding schema snapshot. HEAD is not a safe base for a second pending migration.',
  );
const previous = fromSchema
  ? { stdout: await readFile(fromSchema, 'utf8'), status: 0, stderr: '' }
  : spawnSync('git', ['show', 'HEAD:backend/prisma/schema.prisma'], { encoding: 'utf8' });
if (previous.status) throw new Error(previous.stderr);
const next = await readFile('prisma/schema.prisma', 'utf8');
await mkdir('prisma/.generated', { recursive: true });
await writeFile('prisma/.generated/before.prisma', previous.stdout);
await writeFile('prisma/.generated/after.prisma', next);
const result = spawnSync(
  process.execPath,
  [
    'node_modules/prisma/build/index.js',
    'migrate',
    'diff',
    '--from-schema-datamodel',
    'prisma/.generated/before.prisma',
    '--to-schema-datamodel',
    'prisma/.generated/after.prisma',
    '--script',
  ],
  {
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: 'postgresql://unused:unused@localhost/unused',
    },
  },
);
if (result.status) throw new Error(result.stderr);
await mkdir(`prisma/migrations/${name}`, { recursive: true });
await writeFile(`prisma/migrations/${name}/migration.sql`, result.stdout);
