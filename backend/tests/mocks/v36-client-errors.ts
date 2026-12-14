import { config } from '../../src/config.js';
import { db } from '../../src/db/client.js';
import fixture from './data/v36-client-errors.json' with { type: 'json' };
export async function loadClientErrorFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Client error fixtures require explicit non-production mock mode.');
  const item = fixture.operations['GET /admin/client-errors'].response.items[0]!;
  await db.clientError.upsert({
    where: { id: item.id },
    create: { ...item, origin: 'fixture', createdAt: new Date() },
    update: {},
  });
}
