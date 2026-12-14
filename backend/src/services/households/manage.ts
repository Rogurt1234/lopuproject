import type { Device } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { householdNameInput } from '../../api/household-types.js';
import { verificationEmailConfigured } from '../account-security.js';
import { householdMember, householdWrite } from './access.js';
import { householdDto } from './dto.js';
import { householdChanged } from './stream.js';
export async function createHousehold(userId: string, input: z.input<typeof householdNameInput>) {
  const body = householdNameInput.parse(input),
    row = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { id: userId } });
        if (
          (await tx.household.count({ where: { ownerId: userId } })) >= 3 ||
          (await tx.householdMember.count({ where: { userId } })) >= 10
        )
          throw new AppError(409, 'HOUSEHOLD_LIMIT', 'Account shared-space limit reached.');
        return tx.household.create({
          data: {
            ...body,
            ownerId: userId,
            origin: 'real',
            members: { create: { userId } },
          },
        });
      }),
    );
  return { household: householdDto(row, userId), ...dataMeta() };
}
export async function householdProfile(userId: string, id: string) {
  const group = await householdMember(userId, id),
    [members, links] = await Promise.all([
      db.householdMember.findMany({
        where: { householdId: id },
        include: { user: { select: { displayName: true } } },
        orderBy: { joinedAt: 'asc' },
      }),
      db.householdDevice.findMany({
        where: { householdId: id },
        include: { device: { select: { id: true, name: true, room: true, ownerId: true } } },
      }),
    ]);
  const allowed = new Set(members.map((m) => m.userId));
  return {
    household: householdDto(group, userId),
    members: members.map((m) => ({
      userId: m.userId,
      displayName: m.user.displayName,
      role: m.userId === group.ownerId ? ('owner' as const) : ('member' as const),
      joinedAt: m.joinedAt.toISOString(),
    })),
    devices: links
      .filter((l) => l.userId === l.device.ownerId && allowed.has(l.userId))
      .map((l) => ({ ...l.device, ownerId: l.userId })),
    ...dataMeta(),
  };
}
export async function renameHousehold(
  userId: string,
  id: string,
  input: z.input<typeof householdNameInput>,
) {
  const body = householdNameInput.parse(input),
    row = await householdWrite(userId, id, true, (tx) =>
      tx.household.update({ where: { id }, data: body }),
    );
  await householdChanged(id, 'member', id);
  return { household: householdDto(row, userId), ...dataMeta() };
}
export async function transferHousehold(userId: string, id: string, newOwnerId: string) {
  const verifyEmail = verificationEmailConfigured();
  const row = await householdWrite(userId, id, true, async (tx) => {
    const target = await tx.householdMember.findFirst({
      where: {
        householdId: id,
        userId: newOwnerId,
        ...(verifyEmail ? { user: { emailVerified: true } } : {}),
      },
    });
    if (!target)
      throw new AppError(
        400,
        'HOUSEHOLD_MEMBER_REQUIRED',
        verifyEmail
          ? 'Choose an existing member with verified email.'
          : 'Choose an existing member.',
      );
    await tx.householdInvite.updateMany({
      where: { householdId: id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date(), deliverySecret: '' },
    });
    return tx.household.update({ where: { id }, data: { ownerId: newOwnerId } });
  });
  await householdChanged(id, 'member', newOwnerId);
  return { household: householdDto(row, userId), ...dataMeta() };
}
export async function deleteHousehold(userId: string, id: string) {
  const recipients = await householdWrite(userId, id, true, async (tx) => {
    const members = await tx.householdMember.findMany({ where: { householdId: id } }),
      links = await tx.householdDevice.findMany({
        where: { householdId: id },
        include: { device: { select: { id: true, generation: true } } },
      });
    await tx.household.delete({ where: { id } });
    return { users: members.map((m) => m.userId), devices: links.map((l) => l.device) };
  });
  await householdChanged(id, 'deleted', id, { ...recipients, reset: true });
}
export async function removeMember(userId: string, id: string, targetId: string) {
  const devices = await householdWrite(userId, id, false, async (tx, row) => {
    if (targetId === row.ownerId)
      throw new AppError(
        409,
        'HOUSEHOLD_TRANSFER_REQUIRED',
        'Transfer or delete the shared space before leaving.',
      );
    if (userId !== row.ownerId && userId !== targetId)
      throw new AppError(
        403,
        'HOUSEHOLD_OWNER_REQUIRED',
        'Only the owner can remove another member.',
      );
    const links = await tx.householdDevice.findMany({
      where: { householdId: id, userId: targetId },
      include: { device: { select: { id: true, generation: true } } },
    });
    if (
      !(await tx.householdMember.deleteMany({ where: { householdId: id, userId: targetId } })).count
    )
      throw new AppError(404, 'HOUSEHOLD_MEMBER_NOT_FOUND', 'Member not found.');
    await tx.householdDevice.deleteMany({ where: { householdId: id, userId: targetId } });
    await tx.calendarConnection.updateMany({
      where: { householdId: id, userId: targetId },
      data: { householdId: null },
    });
    await tx.parcelBookmark.updateMany({
      where: { householdId: id, userId: targetId },
      data: { householdId: null },
    });
    await tx.notification.deleteMany({
      where: { userId: targetId, householdNotice: { householdId: id } },
    });
    return links.map((l) => l.device);
  });
  await householdChanged(id, 'member', targetId, { reset: true, users: [targetId], devices });
}
export async function linkHouseholdDevice(userId: string, id: string, deviceId: string) {
  const result = await householdWrite(userId, id, false, async (tx, row) => {
    const device = await tx.device.findFirst({ where: { id: deviceId, ownerId: userId } });
    if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Owned display not found.');
    await tx.device.update({ where: { id: deviceId }, data: { generation: device.generation } });
    const old = await tx.householdDevice.findUnique({ where: { deviceId } });
    await tx.householdDevice.upsert({
      where: { deviceId },
      create: { deviceId, householdId: id, userId },
      update: { householdId: id, userId },
    });
    return { row, device, old: old?.householdId };
  });
  if (result.old && result.old !== id)
    await householdChanged(result.old, 'device', deviceId, {
      reset: true,
      devices: [result.device],
    });
  await householdChanged(id, 'device', deviceId, { reset: true });
  return { household: householdDto(result.row, userId), ...dataMeta() };
}
export async function unlinkHouseholdDevice(userId: string, id: string, deviceId: string) {
  const device = await householdWrite(userId, id, false, async (tx, row) => {
    const link = await tx.householdDevice.findFirst({
      where: { deviceId, householdId: id },
      include: { device: true },
    });
    if (!link) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Linked display not found.');
    if (userId !== row.ownerId && link.device.ownerId !== userId)
      throw new AppError(
        403,
        'HOUSEHOLD_OWNER_REQUIRED',
        'Only the shared-space or display owner can detach it.',
      );
    await tx.householdDevice.delete({ where: { deviceId } });
    return link.device;
  });
  await householdChanged(id, 'device', deviceId, { reset: true, devices: [device] });
}
export async function accountHouseholds(userId: string) {
  return {
    households: (
      await db.household.findMany({
        where: { ...dataOrigin(), members: { some: { userId } } },
        orderBy: { createdAt: 'asc' },
      })
    ).map((h) => householdDto(h, userId)),
    ...dataMeta(),
  };
}
export function validHouseholdDevice(device: Device) {
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  return device.ownerId;
}
