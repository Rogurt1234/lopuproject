import { createHash } from 'node:crypto';
import { db } from '../../src/db/client.js';
import { deadLetterSchema } from '../../src/api/v8-operations.js';
import { config } from '../../src/config.js';
import raw from './data/v8-phase1.json' with { type: 'json' };
import { loadHomeFixtures } from './v8-home.js';
import { loadHouseholdFixtures } from './v8-household.js';
export async function loadV8Fixtures() {
  if (config.NODE_ENV !== 'test' && config.NODE_ENV !== 'test')
    throw new Error('Fixtures require the isolated test runner or an isolated test process');
  const fixture = raw;
  await loadHomeFixtures();
  await loadHouseholdFixtures();
  for (const item of fixture.deadLetters.items) {
    const row = deadLetterSchema.parse(item);
    const data = {
      ...row,
      firstFailedAt: new Date(),
      lastFailedAt: new Date(),
      fingerprint: createHash('sha256').update(row.id).digest('hex'),
    };
    await db.fetchFailure.upsert({ where: { id: row.id }, create: data, update: data });
  }
}
