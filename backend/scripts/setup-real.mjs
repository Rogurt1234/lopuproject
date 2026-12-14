import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { parse } from 'dotenv';
import { localPostgres } from './test-environment.mjs';
const existing = await readFile('.env', 'utf8').catch(() => null);
if (existing === null)
  await writeFile(
    '.env',
    `DATABASE_URL=${process.env.DATABASE_URL ?? localPostgres}\nSESSION_SECRET=${randomBytes(48).toString('hex')}\nINTEGRATIONS_KEY=${randomBytes(32).toString('base64')}\nFORECAST_SERVICE_TOKEN=${randomBytes(32).toString('hex')}\nJOBS_ENABLED=true\nPORT=3001\nHOST=127.0.0.1\nVITE_ORIGIN=http://localhost:5173\nADMIN_EMAILS=radevall@mail.ee\nLOG_LEVEL=info\n`,
    { flag: 'wx' },
  );
else if (!process.env.INTEGRATIONS_KEY && !parse(existing).INTEGRATIONS_KEY) {
  const line = 'INTEGRATIONS_KEY=' + randomBytes(32).toString('base64');
  await writeFile(
    '.env',
    /^INTEGRATIONS_KEY\s*=/m.test(existing)
      ? existing.replace(/^INTEGRATIONS_KEY\s*=.*$/m, line)
      : existing.trimEnd() + '\n' + line + '\n',
    { mode: 0o600 },
  );
}
const configured = await readFile('.env', 'utf8');
if ((process.env.DATABASE_URL ?? parse(configured).DATABASE_URL)?.startsWith('file:'))
  throw new Error(
    'Legacy SQLite database retained. Start local PostgreSQL with docker compose up -d db and configure its URL in backend/.env.',
  );
if (!process.env.FORECAST_SERVICE_TOKEN && !parse(configured).FORECAST_SERVICE_TOKEN)
  await writeFile(
    '.env',
    configured.trimEnd() + '\nFORECAST_SERVICE_TOKEN=' + randomBytes(32).toString('hex') + '\n',
    { mode: 0o600 },
  );
for (const action of ['generate', 'migrate']) {
  const result = spawnSync(process.execPath, ['scripts/database.mjs', action], {
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const seed = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts'], {
  stdio: 'inherit',
  windowsHide: true,
});
if (seed.error) throw seed.error;
process.exit(seed.status ?? 1);
