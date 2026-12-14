import type { Prisma } from '@prisma/client';
import type { FeatureSubject } from '../../api/feature-types.js';
import { db } from '../../db/client.js';
import { AppError } from '../../lib/errors.js';
import { FLAG_CACHE_MS, onFlagInvalidation } from './store.js';
import { anonymousSubject, type VerifiedSubject } from './rules.js';
import { within } from '../../lib/deadline.js';

const subjects = new Map<string, { value: VerifiedSubject; expiresAt: number }>();
let revision = 0;
onFlagInvalidation(() => {
  revision++;
  subjects.clear();
});
const ownerSelect = {
  id: true,
  disabledAt: true,
  emailVerified: true,
  organizationMemberships: {
    where: { active: true, verifiedAt: { not: null }, organization: { active: true } },
    select: { organizationId: true, role: true },
  },
} satisfies Prisma.UserSelect;
export async function verifiedFeatureSubject(input: FeatureSubject): Promise<VerifiedSubject> {
  const startedAtRevision = revision;
  if (!input.userId && !input.deviceId) {
    if (input.orgId)
      throw new AppError(
        403,
        'FLAG_CONTEXT_FORBIDDEN',
        'Organisation context requires a verified subject.',
      );
    return anonymousSubject();
  }
  const key = JSON.stringify([input.userId, input.deviceId, input.orgId]),
    previous = subjects.get(key);
  if (previous && previous.expiresAt > Date.now()) return previous.value;
  const device = input.deviceId
    ? await within(
        db.device.findUnique({
          where: { id: input.deviceId },
          select: {
            id: true,
            generation: true,
            ownerId: true,
            owner: { select: ownerSelect },
            organizationAssignment: {
              select: {
                organizationId: true,
                generation: true,
                organization: { select: { active: true } },
              },
            },
          },
        }),
        1500,
      )
    : null;
  if (input.deviceId && !device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  if (device && input.userId && device.ownerId !== input.userId)
    throw new AppError(400, 'FLAG_CONTEXT_MISMATCH', 'The device belongs to another account.');
  const user = device
    ? device.owner
    : input.userId
      ? await within(db.user.findUnique({ where: { id: input.userId }, select: ownerSelect }), 1500)
      : null;
  if (input.userId && !user) throw new AppError(404, 'FLAG_TARGET_NOT_FOUND', 'Account not found.');
  const assignment = device?.organizationAssignment;
  const assignedOrg =
    assignment?.organization.active && assignment.generation === device?.generation
      ? assignment.organizationId
      : null;
  const desiredOrg = input.orgId ?? assignedOrg;
  const verified =
    user?.emailVerified &&
    !user.disabledAt &&
    user.organizationMemberships.some(
      (row) => row.organizationId === desiredOrg && ['owner', 'admin', 'editor'].includes(row.role),
    );
  if (input.orgId && (!verified || (device && assignedOrg !== input.orgId)))
    throw new AppError(
      403,
      'FLAG_CONTEXT_FORBIDDEN',
      'Verified organisation membership and device assignment are required.',
    );
  const value: VerifiedSubject = {
    userId: user?.id ?? null,
    deviceId: user && device ? device.id : null,
    orgId: verified ? (desiredOrg ?? null) : null,
    disabled: Boolean(user?.disabledAt),
  };
  if (revision !== startedAtRevision) return verifiedFeatureSubject(input);
  if (subjects.size >= 5000) subjects.delete(subjects.keys().next().value!);
  subjects.set(key, { value, expiresAt: Date.now() + FLAG_CACHE_MS });
  return value;
}
