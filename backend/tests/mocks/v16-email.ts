import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v16-email.json' with { type: 'json' };
import { emailHash, recipientHash } from '../../src/services/email/policy.js';
export async function loadEmailFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Email fixtures require explicit non-production mock mode.');
  const delivery = raw.deliveries.items[0]!,
    suppression = raw.suppressions.items[0]!;
  const expiresAt = new Date(Date.now() + 90 * 86400000);
  await db.emailDelivery.upsert({
    where: { id: delivery.id },
    create: {
      ...delivery,
      createdAt: new Date(delivery.createdAt),
      updatedAt: new Date(delivery.updatedAt),
      acceptedAt: new Date(delivery.acceptedAt),
      key: emailHash('mock-delivery'),
      origin: 'fixture',
      recipientHash: recipientHash('fixture@hommik.invalid'),
      expiresAt,
    },
    update: { expiresAt },
  });
  await db.emailSuppression.upsert({
    where: { id: suppression.id },
    create: {
      ...suppression,
      origin: 'fixture',
      recipientHash: recipientHash('fixture@hommik.invalid'),
      createdAt: new Date(suppression.createdAt),
      expiresAt,
    },
    update: { expiresAt },
  });
}
