import { it, expect, afterEach } from 'vitest';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { AppError } from '../src/lib/errors.js';
import { jobFailureCode, monitoredJob } from '../src/services/monitoring.js';
const name = 'failure-code-' + randomUUID();
afterEach(async () => {
  await db.jobRun.deleteMany({ where: { name } });
  await db.jobLease.deleteMany({ where: { name } });
});
it('retains a verified engine code while omitting its private SQL/message/meta', async () => {
  const failure = new Prisma.PrismaClientKnownRequestError('private-sql-and-user-value', {
    code: 'P1008',
    clientVersion: '6.19.0',
    meta: { private: 'never-store' },
  });
  await expect(
    monitoredJob(name, async () => {
      throw failure;
    }),
  ).rejects.toBe(failure);
  const row = await db.jobRun.findFirstOrThrow({ where: { name } });
  expect(row).toMatchObject({ status: 'failed', error: 'PRISMA_P1008' });
  expect(JSON.stringify(row)).not.toMatch(/private-sql|never-store/);
});
it('preserves application errors and rejects arbitrary object codes or malformed engine codes', () => {
  expect(
    jobFailureCode(new AppError(503, 'UPSTREAM_UNAVAILABLE', 'private-provider-message')),
  ).toBe('UPSTREAM_UNAVAILABLE');
  expect(jobFailureCode({ code: 'P1008', message: 'private' })).toBe('JOB_FAILED');
  expect(jobFailureCode(new Error('private-user-value'))).toBe('JOB_FAILED');
  expect(
    jobFailureCode(
      new Prisma.PrismaClientKnownRequestError('private', {
        code: 'SECRET_TOKEN',
        clientVersion: '6.19.0',
      }),
    ),
  ).toBe('JOB_FAILED');
});
