import { createECDH, randomBytes } from 'node:crypto';
import { db } from '../../src/db/client.js';
import { savePushSettings } from '../../src/services/push/settings.js';
export function testVapidConfig() {
  const curve = createECDH('prime256v1');
  curve.generateKeys();
  const raw = curve.getPrivateKey(),
    privateKey = Buffer.concat([Buffer.alloc(32 - raw.length), raw]);
  return {
    VAPID_PUBLIC_KEY: curve.getPublicKey().toString('base64url'),
    VAPID_PRIVATE_KEY: privateKey.toString('base64url'),
    VAPID_SUBJECT: 'mailto:owner@hommik.test',
    MOCK_MODE: false,
  };
}
export function testSubscriptionKeys() {
  const curve = createECDH('prime256v1');
  curve.generateKeys();
  return {
    p256dh: curve.getPublicKey().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
}
export const testPushOptIn = (userId: string) =>
  savePushSettings(userId, {
    categories: { electricity: true, system: true },
    quietHours: { from: '00:00', to: '00:00' },
  });
export const storedTestNotice = (
  userId: string,
  title: string,
  body: string,
  type = 'electricity',
) =>
  db.notification.create({
    data: {
      userId,
      title,
      body,
      type,
      createdAt: new Date(),
      deliveryDate: new Date().toISOString().slice(0, 10),
    },
  });
