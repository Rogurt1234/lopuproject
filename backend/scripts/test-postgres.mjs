import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { isolatedTestEnvironment, localPostgres, postgresUrl } from './test-environment.mjs';

export function runNode(args, env = process.env, { quiet = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      windowsHide: true,
      stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    });
    let output = '';
    if (quiet)
      for (const stream of [child.stdout, child.stderr])
        stream.on('data', (chunk) => {
          output = (output + chunk.toString()).slice(-16000);
        });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolve();
      else {
        if (output) process.stderr.write(output);
        reject(new Error(`${args[0]} failed with exit status ${code}`));
      }
    });
  });
}

export async function provisionTestDatabases(workers = 1, { e2e = false, migrate = true } = {}) {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Test runner refuses production mode.');
  if (!Number.isInteger(workers) || workers < 1 || workers > 12)
    throw new Error('Use 1–12 PostgreSQL test workers.');
  const maintenance = postgresUrl(
    process.env.TEST_DATABASE_URL ?? process.env.LOCAL_POSTGRES_URL ?? localPostgres,
  );
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(maintenance.hostname))
    throw new Error('Tests require a local PostgreSQL service.');
  const template = `hommik_${e2e ? 'e2e' : 'test'}_${randomBytes(6).toString('hex')}`;
  maintenance.pathname = '/postgres';
  maintenance.searchParams.delete('schema');
  maintenance.searchParams.set('connect_timeout', '3');
  const urlFor = (name) => {
    const url = new URL(maintenance);
    url.pathname = '/' + name;
    return url.href;
  };
  const { PrismaClient } = await import('@prisma/client');
  const admin = new PrismaClient({ datasourceUrl: maintenance.href });
  const created = [];
  const cleanup = async () => {
    try {
      const results = await Promise.allSettled(
        created.splice(0).map((name) => admin.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`)),
      );
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) throw failed.reason;
    } finally {
      await admin.$disconnect();
    }
  };
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${template}"`);
    created.push(template);
    const env = isolatedTestEnvironment({
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: urlFor(template),
    });
    if (migrate) await runNode(['scripts/database.mjs', 'migrate'], env, { quiet: true });
    const urls = [];
    if (e2e) urls.push(env.DATABASE_URL);
    else {
      const results = await Promise.allSettled(
        Array.from({ length: workers }, async (_, index) => {
          const name = `${template}_${index + 1}`;
          await admin.$executeRawUnsafe(`CREATE DATABASE "${name}" TEMPLATE "${template}"`);
          created.push(name);
          return urlFor(name);
        }),
      );
      for (const result of results) {
        if (result.status === 'rejected') throw result.reason;
        urls.push(result.value);
      }
    }
    return { env, urls, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
