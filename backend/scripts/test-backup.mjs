import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, utimes, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { connection, pgTool } from './postgres-tools.mjs';
if (process.env.NODE_ENV !== 'test' || !process.env.BACKUP_TEST_DATABASE_URL)
  throw new Error(
    'Requires NODE_ENV=test and BACKUP_TEST_DATABASE_URL for a dedicated PostgreSQL test server',
  );
const directory = await mkdtemp(path.resolve('.test-backup-')),
  id = randomBytes(8).toString('hex'),
  source = 'hommik_backup_test_' + id,
  restored = source + '_restore',
  url = new URL(process.env.BACKUP_TEST_DATABASE_URL),
  admin = connection(url.href),
  databaseUrl = (name) => {
    const target = new URL(url);
    target.pathname = '/' + name;
    return target.href;
  };
const env = {
    ...process.env,
    DATABASE_URL: databaseUrl(source),
    RESTORE_DATABASE_URL: databaseUrl(restored),
    BACKUP_DIR: path.join(directory, 'archives'),
  },
  checks = {};
const sql = (query, target = admin) =>
  pgTool(
    'psql',
    ['-X', '--no-password', '-A', '-t', '--set=ON_ERROR_STOP=1', '--file=-'],
    target,
    query + '\n',
  );
const run = (script, args = []) =>
  new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(process.execPath, ['scripts/' + script, ...args], {
      env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (v) => (output += v));
    child.stderr.on('data', (v) => (output += v));
    child.once('error', reject);
    child.once('close', (code) => resolve({ code, output }));
  });
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
try {
  await sql(`CREATE DATABASE "${source}"`);
  await sql(`CREATE DATABASE "${restored}"`);
  await sql(
    "CREATE TABLE sample(id integer PRIMARY KEY,label text,payload bytea); INSERT INTO sample VALUES (1,'Tere, Võru — Привет',decode('00ff017f','hex')), (2,'restore sentinel',NULL)",
    connection(env.DATABASE_URL),
  );
  const dump = await run('pg-backup.mjs');
  assert(dump.code === 0, dump.output);
  checks.dump = true;
  const filename = (await readdir(env.BACKUP_DIR)).find((v) => v.endsWith('.dump')),
    file = path.join(env.BACKUP_DIR, filename);
  const result = await run('pg-restore.mjs', [file, '--confirm-empty']);
  assert(result.code === 0, result.output);
  checks.restore = true;
  const data = await sql(
      "SELECT json_agg(row_to_json(s)) FROM (SELECT id,label,encode(payload,'hex') payload FROM sample ORDER BY id) s",
      connection(env.RESTORE_DATABASE_URL),
    ),
    rows = JSON.parse(data);
  assert(
    rows.length === 2 && rows[0].label === 'Tere, Võru — Привет' && rows[0].payload === '00ff017f',
    'Restored rows differ',
  );
  checks.unicodeAndBinary = true;
  const again = await run('pg-restore.mjs', [file, '--confirm-empty']);
  assert(again.code !== 0 && again.output.includes('not empty'), again.output);
  checks.nonemptyTargetRejected = true;
  const bytes = await readFile(file);
  await writeFile(file, Buffer.concat([bytes, Buffer.from('corruption')]));
  const corrupt = await run('pg-restore.mjs', [file, '--confirm-empty']);
  assert(corrupt.code !== 0 && corrupt.output.includes('checksum'), corrupt.output);
  await writeFile(file, bytes);
  checks.corruptArchiveRejected = true;
  const old = path.join(env.BACKUP_DIR, 'hommik-2000-01-01.dump');
  await writeFile(old, 'old-test');
  await writeFile(old + '.json', '{}');
  await utimes(old, new Date(0), new Date(0));
  assert((await run('pg-backup.mjs')).code === 0, 'Retention backup failed');
  assert(
    !(await readdir(env.BACKUP_DIR)).includes(path.basename(old)),
    'Retention did not purge old backup',
  );
  checks.retention14Days = true;
  await writeFile(
    'verification/backup-v8.json',
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        postgres: await pgTool('pg_dump', ['--version'], admin),
        platform: process.platform,
        checks,
        passed: true,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(JSON.stringify(checks));
} finally {
  await sql(`DROP DATABASE IF EXISTS "${restored}" WITH (FORCE)`);
  await sql(`DROP DATABASE IF EXISTS "${source}" WITH (FORCE)`);
  if (
    path.dirname(path.resolve(directory)) !== process.cwd() ||
    !path.basename(directory).startsWith('.test-backup-')
  )
    throw new Error('Unsafe backup test cleanup path');
  await rm(directory, { recursive: true, force: true });
}
