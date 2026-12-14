import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v19-releases.json' with { type: 'json' };
export async function loadReleaseFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Release fixtures require explicit non-production mock mode.');
  await db.release.upsert({
    where: { id: fixture.release.id },
    create: {
      ...fixture.release,
      origin: 'fixture',
      publishedAt: new Date(fixture.release.publishedAt),
    },
    update: {},
  });
}
