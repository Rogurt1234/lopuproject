import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { backend, root } from './school-packages.mjs';
import { localDatabase, migrateLegacyEnv, projectState } from './local-postgres.mjs';

export async function developmentDatabase() {
  const file = path.join(backend, '.env');
  const source = await readFile(file, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  const { parse } = createRequire(path.join(backend, 'package.json'))('dotenv');
  const configured = parse(source).DATABASE_URL;
  const state = await projectState(root);
  const database = await localDatabase(state, {
    configured,
    override: process.env.DATABASE_URL,
    forceEmbedded: process.env.HOMMIK_DATABASE === 'embedded',
  });
  return {
    ...database,
    env: { ...process.env, DATABASE_URL: database.url },
    async migrateEnvironment() {
      if (!database.legacy) return null;
      const current = await readFile(file, 'utf8');
      if (parse(current).DATABASE_URL !== configured) throw new Error('Database URL changed during setup. Restart to retry.');
      return migrateLegacyEnv(file, current, database.url, state, source);
    },
  };
}
