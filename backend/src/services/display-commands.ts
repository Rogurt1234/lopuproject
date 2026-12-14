import type { Device, DeviceAction, DeviceRotationTrial, Prisma } from '@prisma/client';
import type { z } from 'zod';
import {
  commandState,
  deviceCommand,
  rotationInput,
  rotationTrial,
} from '../api/display-commands.js';
import { displaySettingsSchema } from '../api/device-types.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { lockDisplay, requireHousehold } from './remote-access.js';
import { devicesLocale } from './remote-notices.js';
import { publishDeviceStream } from './stream.js';

const notFound = () =>
  new AppError(404, 'ACTION_NOT_FOUND', 'The command or rotation trial is absent or expired.');
const dispatchMs = 30000;
const confirmMs = 15000;
const rotationDto = (trial: DeviceRotationTrial) =>
  rotationTrial.parse({
    id: trial.id,
    orientation: trial.orientation,
    rotationDegrees: trial.rotationDegrees,
    expiresAt: trial.expiresAt.toISOString(),
    applied: trial.applied,
  });
const frame = (device: Device) => ({
  deviceId: device.id,
  generation: device.generation,
  updatedAt: new Date().toISOString(),
});

function commandDto(row: DeviceAction, locale: 'et' | 'en') {
  const command = row.type === 'reboot' ? 'restart' : row.type;
  const condition = row.status ?? (+row.expiresAt <= Date.now() ? 'timed_out' : 'queued');
  const message =
    condition === 'timed_out'
      ? locale === 'en'
        ? 'Display is not responding'
        : 'Ekraan ei vasta'
      : condition === 'failed'
        ? locale === 'en'
          ? 'Display command failed'
          : 'Ekraani käsk ebaõnnestus'
        : null;
  return commandState.parse({
    id: row.id,
    command,
    status: condition,
    message,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  });
}

export async function queueDisplayCommand(
  id: string,
  userId: string,
  command: z.infer<typeof deviceCommand>,
  confirmationId?: string,
) {
  if (confirmationId && command !== 'factory-reset')
    throw new AppError(400, 'VALIDATION_ERROR', 'Confirmations only apply to factory reset.');
  const queued = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    await requireHousehold(tx, device, userId);
    const now = new Date();
    const expiresAt = new Date(+now + dispatchMs);
    const type = command === 'restart' ? 'reboot' : command;
    const scope = { deviceId: id, generation: device.generation, requestedBy: userId, type };
    if (command === 'factory-reset' && !confirmationId) {
      await tx.deviceAction.deleteMany({ where: { ...scope, status: 'confirm' } });
      const record = await tx.deviceAction.create({
        data: { ...scope, expiresAt, status: 'confirm' },
      });
      return { confirmation: { id: record.id, expiresAt: expiresAt.toISOString() } };
    }
    if (confirmationId) {
      const result = await tx.deviceAction.updateMany({
        where: { ...scope, id: confirmationId, status: 'confirm', expiresAt: { gt: now } },
        data: { status: null, expiresAt },
      });
      if (!result.count) throw notFound();
    }
    const row = confirmationId
      ? await tx.deviceAction.findUniqueOrThrow({ where: { id: confirmationId } })
      : await tx.deviceAction.create({ data: { ...scope, expiresAt } });
    return { row, device };
  });
  if ('confirmation' in queued) return { confirmation: queued.confirmation! };
  const { row, device } = queued;
  await publishDeviceStream(
    'device.action',
    {
      ...frame(device),
      action: {
        id: row.id,
        type: row.type,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
      },
    },
    id,
    device.generation,
  ).catch(() => {});
  return { action: commandDto(row, await devicesLocale(userId)) };
}

export async function displayCommandStatus(id: string, userId: string, actionId: string) {
  const row = await db.deviceAction.findFirst({
    where: {
      id: actionId,
      deviceId: id,
      requestedBy: userId,
      OR: [{ status: null }, { status: { not: 'confirm' } }],
    },
  });
  if (!row) throw notFound();
  return { action: commandDto(row, await devicesLocale(userId)) };
}

export async function activeRotation(device: Device) {
  const row = await db.deviceRotationTrial.findFirst({
    where: { deviceId: device.id, generation: device.generation, expiresAt: { gt: new Date() } },
  });
  return row ? rotationDto(row) : null;
}

export async function beginRotation(
  tx: Prisma.TransactionClient,
  device: Device,
  input: z.infer<typeof rotationInput>,
) {
  const previous = await tx.deviceRotationTrial.findUnique({ where: { deviceId: device.id } });
  if (previous && +previous.expiresAt > Date.now() && previous.generation === device.generation)
    throw new AppError(
      409,
      'CONFLICT',
      'Confirm the current rotation before starting another trial.',
    );
  if (previous) await tx.deviceRotationTrial.delete({ where: { id: previous.id } });
  return rotationDto(
    await tx.deviceRotationTrial.create({
      data: {
        deviceId: device.id,
        generation: device.generation,
        ...input,
        expiresAt: new Date(Date.now() + dispatchMs),
      },
    }),
  );
}

export async function publishRotation(device: Device, trial: z.infer<typeof rotationTrial>) {
  await publishDeviceStream(
    'device.rotation.trial',
    { ...frame(device), trial },
    device.id,
    device.generation,
  ).catch(() => {});
}

export async function acknowledgeRotation(
  id: string,
  generation: number,
  trialId: string,
  applied: boolean,
) {
  return db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    const trial = await tx.deviceRotationTrial.findUnique({ where: { deviceId: id } });
    const now = Date.now();
    if (
      !trial ||
      trial.id !== trialId ||
      trial.generation !== generation ||
      device.generation !== generation ||
      +trial.expiresAt <= now
    )
      throw notFound();
    if (trial.applied) return { expiresAt: trial.expiresAt.toISOString() };
    const expiresAt = new Date(now + (applied ? confirmMs : 0));
    await tx.deviceRotationTrial.update({ where: { id: trialId }, data: { applied, expiresAt } });
    return { expiresAt: expiresAt.toISOString() };
  });
}

export async function confirmRotation(id: string, userId: string, trialId: string) {
  const result = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    await requireHousehold(tx, device, userId);
    const row = await tx.deviceRotationTrial.findUnique({ where: { deviceId: id } });
    if (
      !row ||
      row.id !== trialId ||
      !row.applied ||
      row.generation !== device.generation ||
      +row.expiresAt <= Date.now()
    )
      throw notFound();
    const current = displaySettingsSchema.parse(device.settings);
    const settings = displaySettingsSchema.parse({
      ...current,
      orientation: row.orientation,
      rotationDegrees: row.rotationDegrees,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    });
    await tx.deviceRotationTrial.delete({ where: { id: row.id } });
    await tx.device.update({ where: { id }, data: { settings } });
    await tx.devicePlan.updateMany({
      where: { deviceId: id, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() },
    });
    return { device, settings };
  });
  await publishDeviceStream(
    'device.settings',
    {
      ...frame(result.device),
      settings: result.settings,
    },
    id,
    result.device.generation,
  ).catch(() => {});
  return { confirmed: true as const };
}
