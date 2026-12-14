import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v17-push.json' with { type: 'json' };
export async function loadPushFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Push fixtures require explicit non-production mock mode.');
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } }),
    row = raw.subscriptions.subscriptions[0]!;
  await db.pushPreference.upsert({
    where: { userId: owner.id },
    create: { userId: owner.id, categories: raw.settings.categories },
    update: {},
  });
  await db.pushSubscription.upsert({
    where: { id: row.id },
    create: {
      id: row.id,
      userId: owner.id,
      origin: 'fixture',
      endpoint: raw.subscriptionInput.endpoint,
      ...raw.subscriptionInput.keys,
      createdAt: new Date(row.createdAt),
    },
    update: {},
  });
}
