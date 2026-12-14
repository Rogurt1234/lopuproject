import { PrismaClient } from '@prisma/client';
import { config } from '../config.js';
import { assertTestDatabase } from '../../scripts/test-environment.mjs';

if (process.env.VITEST === 'true') assertTestDatabase(process.env);
const url = new URL(config.DATABASE_URL);
if (!url.searchParams.has('connection_limit'))
  url.searchParams.set('connection_limit', String(config.DB_POOL_SIZE));
if (!url.searchParams.has('pool_timeout'))
  url.searchParams.set('pool_timeout', String(config.DB_POOL_TIMEOUT_SECONDS));
export const db = new PrismaClient({ datasourceUrl: url.href });
