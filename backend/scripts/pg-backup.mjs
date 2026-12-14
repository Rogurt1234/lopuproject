import { mkdir, rename, writeFile, readdir, stat, unlink, open } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { connection, pgTool, checksum } from './postgres-tools.mjs';
const directory = path.resolve(process.env.BACKUP_DIR ?? 'var/backups'),
  env = connection(process.env.DATABASE_URL),
  now = new Date(),
  name =
    'hommik-' + now.toISOString().replaceAll(':', '-') + '-' + randomUUID().slice(0, 8) + '.dump';
await mkdir(directory, { recursive: true, mode: 0o700 });
const lockPath = path.join(directory, '.backup.lock');
let lock;
try {
  lock = await open(lockPath, 'wx', 0o600);
} catch {
  throw new Error('Backup lock exists; verify the previous backup stopped before removing it');
}
const final = path.join(directory, name),
  temporary = final + '.partial';
try {
  await pgTool(
    'pg_dump',
    ['--format=custom', '--no-owner', '--no-acl', '--file=' + temporary],
    env,
  );
  const sha256 = await checksum(temporary);
  await rename(temporary, final);
  await writeFile(
    final + '.json',
    JSON.stringify(
      {
        file: name,
        sha256,
        createdAt: now.toISOString(),
        format: 'postgres-custom',
        database: env.PGDATABASE,
      },
      null,
      2,
    ) + '\n',
    { mode: 0o600, flag: 'wx' },
  );
  for (const entry of await readdir(directory)) {
    if (!/^hommik-.*\.dump$/.test(entry)) continue;
    const candidate = path.resolve(directory, entry);
    if (path.dirname(candidate) !== directory) throw new Error('Unsafe backup retention path');
    if ((await stat(candidate)).mtimeMs < +now - 14 * 86400000) {
      await unlink(candidate);
      await unlink(candidate + '.json').catch(() => undefined);
    }
  }
  console.log(JSON.stringify({ backup: name, sha256, retentionDays: 14 }));
} finally {
  await unlink(temporary).catch(() => undefined);
  await lock.close();
  await unlink(lockPath);
}
