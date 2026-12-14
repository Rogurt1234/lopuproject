import type { Device, DeviceRemoteChange, Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { ZONE } from '../lib/time.js';
import { deliverNotification } from './delivery.js';

export async function devicesLocale(
  userId: string,
  client: Pick<Prisma.TransactionClient, 'preferences'> = db,
) {
  const preferences = await client.preferences.findUnique({
    where: { userId },
    select: { language: true },
  });
  return preferences?.language === 'en' ? 'en' : 'et';
}

async function notify(device: Device, noticeId: string, count: number, when: Date) {
  if (!device.ownerId) return;
  const en = (await devicesLocale(device.ownerId)) === 'en';
  const title = en ? 'Display QR changes' : 'Ekraani QR-muudatused';
  const body = en
    ? `${device.name} · ${count} QR changes`
    : `${device.name} · ${count} QR-muudatust`;
  const notification = await db.$transaction(async (tx) => {
    const current = await tx.device.findFirst({
      where: { id: device.id, ownerId: device.ownerId!, generation: device.generation },
    });
    if (!current || current.remoteNotifications !== device.remoteNotifications) return null;
    const created = await tx.notification.createMany({
      data: [
        {
          id: noticeId,
          userId: device.ownerId!,
          type: 'reminder',
          title,
          body,
          deliveryDate: DateTime.fromJSDate(when, { zone: ZONE }).toISODate()!,
          data: { kind: 'display-qr', deviceId: device.id, count },
        },
      ],
      skipDuplicates: true,
    });
    return created.count ? { id: noticeId, userId: device.ownerId!, title, body } : null;
  });
  if (notification) await deliverNotification(notification);
}

export async function notifyRemoteChange(device: Device, change: DeviceRemoteChange) {
  if (device.remoteNotifications === 'every_change')
    await notify(device, 'display-qr-' + change.id, 1, change.createdAt);
}

export async function remoteRetention(now = new Date()) {
  const cutoff = new Date(+now - 30 * 86400000);
  const today = DateTime.fromJSDate(now, { zone: ZONE }).startOf('day');
  const previous = today.minus({ days: 1 });
  const relevant = {
    createdAt: { gte: previous.toJSDate(), lt: today.toJSDate() },
    source: { in: ['qr', 'undo'] },
  };
  const devices = await db.device.findMany({
    where: {
      ownerId: { not: null },
      remoteNotifications: 'daily',
      remoteChanges: { some: relevant },
    },
  });
  await Promise.allSettled(
    devices.map(async (device) => {
      const count = await db.deviceRemoteChange.count({
        where: { deviceId: device.id, generation: device.generation, ...relevant },
      });
      if (count)
        await notify(
          device,
          `display-qr-${device.id}-${device.generation}-${previous.toISODate()}`,
          count,
          previous.toJSDate(),
        );
    }),
  );
  await db.$transaction([
    db.deviceSetupCode.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.pairingCode.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.onboardingDraft.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.devicePerformanceHour.deleteMany({ where: { hour: { lt: new Date(+now - 2 * 86400000) } } }),
    db.pendingSetupClaim.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.device.updateMany({
      where: { setupPhoneUntil: { lt: now }, pendingSetupClaim: { is: null } },
      data: { setupPhoneHash: null, setupPhoneUntil: null, setupPhoneCodeHash: null },
    }),
    db.deviceRemoteCode.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.deviceRemoteSession.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.deviceRotationTrial.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.deviceRemoteChange.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    db.deviceRemoteScanDay.deleteMany({
      where: { date: { lt: new Date(today.minus({ days: 29 }).toISODate()!) } },
    }),
  ]);
}
