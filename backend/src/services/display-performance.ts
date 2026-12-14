import type { Device, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { displaySettingsSchema } from '../api/device-types.js';

const hourMs = 3600000;
export async function recordDisplayPerformance(
  tx: Prisma.TransactionClient,
  device: Device,
  dropped: number,
  now = new Date(),
) {
  const hour = new Date(Math.floor(+now / hourMs) * hourMs);
  const scope = { deviceId: device.id, generation: device.generation, hour };
  await tx.devicePerformanceHour.upsert({
    where: { deviceId_generation_hour: scope },
    create: { ...scope, samples: 1, droppedSum: dropped },
    update: { samples: { increment: 1 }, droppedSum: { increment: dropped } },
  });
}

export async function displayPerformance(device: Device, now = new Date()) {
  const requested = displaySettingsSchema.parse(device.settings).performance;
  if (requested !== 'auto') return requested;
  const oldest = new Date(Math.floor(+now / hourMs) * hourMs - 23 * hourMs);
  const sum = await db.devicePerformanceHour.aggregate({
    where: { deviceId: device.id, generation: device.generation, hour: { gte: oldest, lte: now } },
    _sum: { samples: true, droppedSum: true },
  });
  return (sum._sum.droppedSum ?? 0) > 5 * (sum._sum.samples ?? 0) ? 'lite' : 'full';
}
