import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const actions = {
  generate: ['generate'],
  migrate: ['migrate', 'deploy'],
  status: ['migrate', 'status'],
};
const command = process.argv[2];
if (!Object.hasOwn(actions, command)) throw new Error('Use generate, migrate or status');
if (command !== 'generate' && !/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL ?? '')) {
  throw new Error('Set DATABASE_URL to a PostgreSQL connection URL.');
}
const result = spawnSync(
  process.execPath,
  ['node_modules/prisma/build/index.js', ...actions[command], '--schema', 'prisma/schema.prisma'],
  {
    stdio: 'inherit',
    windowsHide: true,
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
