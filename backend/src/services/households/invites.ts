import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { sealIntegration, openIntegration } from '../integration-crypto.js';
import { sendEmail } from '../delivery.js';
import { verificationEmailConfigured } from '../account-security.js';
import { householdWrite, householdMember } from './access.js';
import { householdDto, inviteDto } from './dto.js';
import { householdChanged } from './stream.js';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
export async function createInvite(userId: string, id: string, email: string) {
  if (!verificationEmailConfigured())
    throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Invitation email is not configured.');
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.emailVerified)
    throw new AppError(
      403,
      'EMAIL_VERIFICATION_REQUIRED',
      'Verify your email before sending invitations.',
    );
  const target = z.email().max(254).parse(email.trim().toLowerCase()),
    token = randomBytes(32).toString('hex'),
    inviteId = randomUUID();
  const row = await householdWrite(userId, id, true, async (tx) => {
    if (
      (await tx.householdInvite.count({
        where: { householdId: id, createdAt: { gte: new Date(Date.now() - 3600000) } },
      })) >= 5
    )
      throw new AppError(
        429,
        'INVITE_RATE_LIMITED',
        'At most five invitations can be created per hour.',
      );
    if ((await tx.householdMember.count({ where: { householdId: id } })) >= 10)
      throw new AppError(409, 'HOUSEHOLD_LIMIT', 'A shared space supports ten members.');
    if (
      await tx.householdInvite.findFirst({
        where: {
          householdId: id,
          email: target,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      })
    )
      throw new AppError(
        409,
        'INVITE_PENDING',
        'Revoke the existing invitation before sending another.',
      );
    return tx.householdInvite.create({
      data: {
        id: inviteId,
        householdId: id,
        inviterId: userId,
        email: target,
        tokenHash: hash(token),
        deliverySecret: sealIntegration({ token }, 'household-invite:' + inviteId),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
  });
  return { invite: inviteDto(row), ...dataMeta() };
}
export async function listInvites(userId: string, id: string) {
  const group = await householdMember(userId, id);
  if (group.ownerId !== userId)
    throw new AppError(403, 'HOUSEHOLD_OWNER_REQUIRED', 'Only the owner can read invitations.');
  return {
    invites: (
      await db.householdInvite.findMany({
        where: { householdId: id },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
    ).map(inviteDto),
    ...dataMeta(),
  };
}
export async function revokeInvite(userId: string, id: string, inviteId: string) {
  await householdWrite(userId, id, true, (tx) =>
    tx.householdInvite.updateMany({
      where: { id: inviteId, householdId: id, acceptedAt: null },
      data: { revokedAt: new Date(), deliverySecret: '' },
    }),
  );
}
export async function acceptInvite(userId: string, token: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (verificationEmailConfigured() && !user.emailVerified)
    throw new AppError(
      403,
      'EMAIL_VERIFICATION_REQUIRED',
      'Verify the invited email address first.',
    );
  const invite = await db.householdInvite.findFirst({
    where: { tokenHash: hash(token), household: dataOrigin() },
  });
  if (!invite || invite.email !== user.email)
    throw new AppError(404, 'INVITE_NOT_FOUND', 'Invitation not found for this account.');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.household.update({
        where: { id: invite.householdId },
        data: { updatedAt: new Date() },
      });
      const current = await tx.householdInvite.findUniqueOrThrow({ where: { id: invite.id } });
      if (current.acceptedAt || current.revokedAt || +current.expiresAt <= Date.now())
        throw new AppError(409, 'INVITE_EXPIRED', 'Invitation has expired or was already used.');
      const exists = await tx.householdMember.findUnique({
        where: { householdId_userId: { householdId: invite.householdId, userId } },
      });
      if (!exists) {
        if (
          (await tx.householdMember.count({ where: { householdId: invite.householdId } })) >= 10 ||
          (await tx.householdMember.count({ where: { userId } })) >= 10
        )
          throw new AppError(409, 'HOUSEHOLD_LIMIT', 'Shared-space membership limit reached.');
        await tx.householdMember.create({ data: { householdId: invite.householdId, userId } });
      }
      await tx.householdInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date(), deliverySecret: '' },
      });
      return tx.household.findUniqueOrThrow({ where: { id: invite.householdId } });
    }),
  );
  await householdChanged(row.id, 'member', userId);
  return { household: householdDto(row, userId), ...dataMeta() };
}
export async function deliverHouseholdInvites() {
  if (!config.SMTP_HOST || !config.SMTP_FROM) return;
  const rows = await db.householdInvite.findMany({
    where: {
      sentAt: null,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      attempts: { lt: 5 },
      nextAttemptAt: { lte: new Date() },
      household: dataOrigin(),
    },
    include: {
      household: { select: { name: true } },
      inviter: { select: { preferences: { select: { language: true } } } },
    },
    take: 20,
    orderBy: { createdAt: 'asc' },
  });
  for (const row of rows) {
    const claimed = await databaseWrite(() =>
      db.householdInvite.updateMany({
        where: {
          id: row.id,
          attempts: row.attempts,
          sentAt: null,
          revokedAt: null,
          acceptedAt: null,
        },
        data: {
          attempts: { increment: 1 },
          nextAttemptAt: new Date(Date.now() + Math.min(86400000, 60000 * 5 ** row.attempts)),
        },
      }),
    );
    if (!claimed.count) continue;
    let sent = false;
    try {
      const { token } = z
          .object({ token: z.string() })
          .parse(openIntegration(row.deliverySecret, 'household-invite:' + row.id)),
        link = new URL('/households/invite', config.PUBLIC_APP_URL);
      link.searchParams.set('token', token);
      sent = await sendEmail(
        row.email,
        'Hommik: kutse ühisesse koju',
        row.household.name + '\n' + link.href,
        '<household-invite-' + row.id + '@hommik>',
        row.inviterId,
        { kind: 'invite', householdName: row.household.name, link: link.href },
        (await import('../../api/email-types.js')).emailLanguageSchema
          .catch('et')
          .parse(row.inviter.preferences?.language),
      );
    } catch {
      sent = false;
    }
    await databaseWrite(() =>
      db.householdInvite.updateMany({
        where: { id: row.id, revokedAt: null, acceptedAt: null },
        data: sent
          ? { sentAt: new Date(), deliverySecret: '', lastError: null }
          : { lastError: 'EMAIL_DELIVERY_FAILED' },
      }),
    );
  }
}
